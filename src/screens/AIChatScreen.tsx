import React, { useState, useRef, useMemo } from 'react';
import { ActivityIndicator, Alert, FlatList, Keyboard, Linking, NativeScrollEvent, NativeSyntheticEvent, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react-native';
import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system/legacy';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';
import { font, radius, space, type, useDesign } from '../constants/design';
import { CustomAlert } from '../components/CustomAlert';
import { KeyboardSpace } from '../components/KeyboardSpace';
import { MarkdownText } from '../components/MarkdownText';
import { Note, ScreenHeader } from '../components/Screen';
import { Key } from '../components/device/Key';
import { Tick } from '../components/device/Tick';
import { aiService } from '../services/aiService';
import { soundService } from '../services/SoundService';
import { useAIStore, isCoachReady, ChatMessage } from '../store/aiStore';
import { useDailyGoalsStore } from '../store/dailyGoalsStore';
import { useLanguageStore } from '../store/languageStore';
import { useSettingsStore } from '../store/settingsStore';
import { useThemeStore } from '../store/themeStore';
import { exportData, dataToJSON } from '../utils/backup';

const AIChatScreen = () => {
  const d = useDesign();
  const { t, i18n } = useTranslation();
  const { chatMessages, addChatMessage, deleteChatMessages, clearChatMessages, customSystemPrompt, setCustomSystemPrompt, chatSoundsEnabled, chatSoundType } = useAIStore();
  const addGoal = useDailyGoalsStore(state => state.addGoal);
  const deleteGoal = useDailyGoalsStore(state => state.deleteGoal);
  const clearGoals = useDailyGoalsStore(state => state.clearGoals);
  const updateGoal = useDailyGoalsStore(state => state.updateGoal);
  const startGoalTimer = useDailyGoalsStore(state => state.startGoalTimer);
  const decomposeGoal = useDailyGoalsStore(state => state.decomposeGoal);
  const updateSubTask = useDailyGoalsStore(state => state.updateSubTask);
  const deleteSubTask = useDailyGoalsStore(state => state.deleteSubTask);
  const setIsDarkMode = useThemeStore(state => state.setIsDarkMode);
  const setThemeId = useThemeStore(state => state.setThemeId);
  const setLanguage = useLanguageStore(state => state.setLanguage);
  const resetLanguage = useLanguageStore(state => state.resetState);
  const setSoundsEnabled = useThemeStore(state => state.setSoundsEnabled);
  const setAmbientSound = useThemeStore(state => state.setAmbientSound);
  const setUnlimitedGoalsEnabled = useSettingsStore(state => state.setUnlimitedGoalsEnabled);
  const setIsZenMode = useThemeStore(state => state.setIsZenMode);

  const hasCoach = useAIStore(isCoachReady);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const [clearChatAlertVisible, setClearChatAlertVisible] = useState(false);
  const [deleteMessageAlertVisible, setDeleteMessageAlertVisible] = useState(false);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const flatListRef = useRef<FlatList>(null);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetY = event.nativeEvent.contentOffset.y;
    const contentHeight = event.nativeEvent.contentSize.height;
    const layoutHeight = event.nativeEvent.layoutMeasurement.height;

    // Alttan 100 pikselden fazla uzaklaşırsa butonu göster
    const isCloseToBottom = contentHeight - layoutHeight - offsetY < 100;
    setShowScrollToBottom(!isCloseToBottom);
  };

  const scrollToBottom = () => {
    flatListRef.current?.scrollToEnd({ animated: true });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  // Hoşgeldin mesajını her zaman en başta tut (persist edilmez, sadece görüntülenir)
  const displayMessages = useMemo(() => {
    const welcomeMsg = {
      id: 'welcome',
      text: t('settings.ai.chat.welcome'),
      role: 'model' as const,
      timestamp: 0, // En üstte kalması için 0 veriyoruz
    };
    return [welcomeMsg, ...chatMessages];
  }, [chatMessages, t]);

  // Sohbet geçmişini Gemini formatına çevir (Sadece mesajlar değişince güncellenir)
  const chatHistory = useMemo(() => {
    return chatMessages.map(msg => ({
      role: msg.role,
      parts: [{ text: msg.text }]
    }));
  }, [chatMessages]);

  const playChatSound = (type: 'send' | 'receive') => {
    if (!chatSoundsEnabled) return;

    if (chatSoundType === 'pop') {
      soundService.playClick();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } else if (chatSoundType === 'digital') {
      if (type === 'receive') soundService.playComplete();
      else soundService.playClick();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.selectionAsync();
    }
  };

  const handleSend = async () => {
    if (!inputText.trim() || isLoading) return;
    if (!hasCoach) return;

    // Context'i tam gönderim anında store'dan çekerek re-render döngüsünü kırıyoruz ve donmayı önlüyoruz
    const storeState = useDailyGoalsStore.getState();
    const goals = storeState.goals;
    const completionData = storeState.completionData;

    const todayDate = new Date();
    const todayStr = todayDate.toISOString().split('T')[0];
    
    // Context boyutu için son 7 ve gelecek 7 günün hedeflerini gönderiyoruz
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(todayDate.getDate() - 7);
    const sevenDaysLater = new Date();
    sevenDaysLater.setDate(todayDate.getDate() + 7);

    const filteredGoals = goals.filter(g => {
      const gDate = new Date(g.date);
      return gDate >= sevenDaysAgo && gDate <= sevenDaysLater;
    });

    // İstatistiksel Context Hazırlama
    // 1. Seri (Streak) Hesaplama
    let streak = 0;
    const formatDateStr = (d: Date) => d.toISOString().split('T')[0];
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayStr = formatDateStr(yesterdayDate);
    
    const todayData = completionData.find(i => i.date === todayStr);
    const yesterdayData = completionData.find(i => i.date === yesterdayStr);
    const isTodaySuccess = todayData && todayData.totalCount > 0 && todayData.percentage >= 70;
    const isYesterdaySuccess = yesterdayData && yesterdayData.totalCount > 0 && yesterdayData.percentage >= 70;

    if (isTodaySuccess || isYesterdaySuccess) {
      const checkDate = isTodaySuccess ? new Date() : yesterdayDate;
      const safetyLimit = 365; // Sonsuz döngü koruması
      let iterations = 0;
      while (iterations < safetyLimit) {
        const checkDateStr = formatDateStr(checkDate);
        const dayEntry = completionData.find(i => i.date === checkDateStr);
        if (dayEntry && dayEntry.totalCount > 0 && dayEntry.percentage >= 70) {
          streak++;
          checkDate.setDate(checkDate.getDate() - 1);
        } else break;
        iterations++;
      }
    }

    // 2. En Çok Çalışılan Kategori
    const completedGoals = goals.filter(g => g.completed);
    const catCounts = completedGoals.reduce((acc, g) => {
      acc[g.category] = (acc[g.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const topCategory = Object.entries(catCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';

    // 3. Genel Özet Verileri
    const totalFocusTimeSec = goals.reduce((s, g) => s + (g.focusTime || 0), 0);
    const totalFocusH = Math.floor(totalFocusTimeSec / 3600);
    const totalFocusM = Math.floor((totalFocusTimeSec % 3600) / 60);
    const totalCompleted = completionData.reduce((s, i) => s + i.completedCount, 0);

    const statsContext = `USER STATS:
    - Total Focus Time: ${totalFocusH}h ${totalFocusM}m
    - Total Completed Tasks: ${totalCompleted}
    - Current Streak: ${streak} days
    - Top Category: ${topCategory}`;

    const goalContext = filteredGoals.length === 0 
      ? `Today is ${todayStr}.\n${statsContext}\nNo goals found in the recent range.` 
      : `Today is ${todayStr}.\n${statsContext}\nRecent Goals (±7 days):\n${filteredGoals.map((g, i) => `${i + 1}. [Date:${g.date}] [ID:${g.id}] ${g.text} (${g.completed ? 'Done' : 'Active'})`).join("\n")}`;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      text: inputText.trim(),
      role: 'user',
      timestamp: Date.now(),
    };

    addChatMessage(userMessage);
    setInputText('');
    setIsLoading(true);
    Keyboard.dismiss();
    playChatSound('send');
    
    try {
      const response = await aiService.chat(
        userMessage.text,
        chatHistory.slice(-10), // Son 10 mesajı gönder (context sınırı için)
        goalContext,
        i18n.language,
        customSystemPrompt
      );

      if (response && response.trim().length > 0) {
        let cleanResponse = response;
        
        // AI Model Actions:
        // 1. CREATE GOAL: Append this at the end if the user wants to add a new task:
        //    [ACTION:CREATE_GOAL:{"text": "Refined Goal Text", "category": "work|health|personal|finance|other"}]
        //    
        // 2. START TIMER: Append this if the user wants to start a timer for an EXISTING goal.
        //    - Format: [ACTION:START_TIMER:{"goalId": "EXACT_ID", "duration": seconds}]
        //    
        // 3. DECOMPOSE GOAL: Append this if the user wants to break down an EXISTING goal into subtasks.
        //    - Format: [ACTION:DECOMPOSE_GOAL:{"goalId": "EXACT_ID"}]
        //    - Use this when the user asks to "parçala", "dilimle", "plan çıkar" or "nasıl yaparım" for a specific task.
        // 
        // 4. DELETE GOAL: Append this if the user specifically asks to REMOVE or DELETE a goal.
        //    - Format: [ACTION:DELETE_GOAL:{"goalId": "EXACT_ID"}]
        //
        // 5. UPDATE GOAL: Append this if the user wants to EDIT or CHANGE an existing goal.
        //    - Format: [ACTION:UPDATE_GOAL:{"goalId": "EXACT_ID", "text": "New Text", "category": "category"}]
        // 
        // Debug: Raw Response Log (Llama formatını anlamak için)
        console.log("[AI RAW RESPONSE]:", response);

        // - Refine user input into professional text for goals.
        // - You can ONLY perform ONE action per response.

        // Action Finder - basit ve kesin calisan versiyon
        const findAction = (type: string) => {
          const pattern = new RegExp('\\[ACTION\\s*:\\s*' + type + '\\s*(?::\\s*([\\s\\S]*?))?\\]', 'i');
          const match = response.match(pattern);
          if (match) {
            console.log('[AI ACTION MATCHED]:', type, 'Full:', match[0]);
            return {
              fullMatch: match[0],
              data: match[1] || null,
              regex: pattern
            };
          }
          return null;
        };

        // Helper to parse action JSON robustly (handles markdown artifacts and array wraps from smaller models)
        const parseActionData = (jsonStr: string | null) => {
          if (!jsonStr) return null;
          try {
            const clean = jsonStr.replace(/```json|```|`|[\n\r]/g, '').trim();
            const parsed = JSON.parse(clean);
            return Array.isArray(parsed) ? parsed[0] : parsed;
          } catch (e) {
            console.error("[AI CHAT] Parse Error:", e, "Raw:", jsonStr);
            return null;
          }
        };

        // Görev Oluşturma Aksiyonu
        const goalMatch = findAction('CREATE_GOAL');
        if (goalMatch) {
          try {
            const data = parseActionData(goalMatch.data);
            if (data && data.text) {
              const success = await addGoal({
                text: data.text,
                category: data.category || 'other',
                date: data.date || todayStr,
              });
              if (success) {
                cleanResponse = cleanResponse.replace(goalMatch.regex, '').trim();
              }
            }
          } catch (e) { console.error("Goal Action Error:", e); }
        }

        // Zamanlayıcı (Odaklanma) Aksiyonu
        const timerMatch = findAction('START_TIMER');
        if (timerMatch) {
          try {
            const data = parseActionData(timerMatch.data);
            if (data && data.goalId) {
              startGoalTimer(data.goalId, data.duration);
              cleanResponse = cleanResponse.replace(timerMatch.regex, '').trim();
              // HomeScreen opens the focus screen when a timer starts
            }
          } catch (e) { console.error("Timer Action Error:", e); }
        }

        // Dilimleme (Decompose) Aksiyonu
        const decomposeMatch = findAction('DECOMPOSE_GOAL');
        if (decomposeMatch) {
          try {
            const data = parseActionData(decomposeMatch.data);
            if (data && data.goalId) {
              await decomposeGoal(data.goalId, i18n.language);
              cleanResponse = cleanResponse.replace(decomposeMatch.regex, '').trim();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          } catch (e) { console.error("Decompose Action Error:", e); }
        }

        // Silme (Delete) Aksiyonu
        const deleteMatch = findAction('DELETE_GOAL');
        if (deleteMatch) {
          try {
            const data = parseActionData(deleteMatch.data);
            if (data && data.goalId) {
              await deleteGoal(data.goalId);
              cleanResponse = cleanResponse.replace(deleteMatch.regex, '').trim();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            }
          } catch (e) { console.error("Delete Action Error:", e); }
        }

        // Güncelleme (Update) Aksiyonu
        const updateMatch = findAction('UPDATE_GOAL');
        if (updateMatch) {
          try {
            const data = parseActionData(updateMatch.data);
            if (data && data.goalId) {
              const updates: any = {};
              if (data.text) updates.text = data.text;
              if (data.category) updates.category = data.category;
              if (data.date) updates.date = data.date;
              
              await updateGoal(data.goalId, updates);
              cleanResponse = cleanResponse.replace(updateMatch.regex, '').trim();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          } catch (e) { console.error("Update Action Error:", e); }
        }

        // Alt Görev Güncelleme (Update Subtask) Aksiyonu
        const updateSubMatch = findAction('UPDATE_SUBTASK');
        if (updateSubMatch) {
          try {
            const data = parseActionData(updateSubMatch.data);
            if (data && data.goalId && data.subTaskId && data.text) {
              await updateSubTask(data.goalId, data.subTaskId, data.text);
              cleanResponse = cleanResponse.replace(updateSubMatch.regex, '').trim();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          } catch (e) { console.error("Update Subtask Error:", e); }
        }

        // Alt Görev Silme (Delete Subtask) Aksiyonu
        const deleteSubMatch = findAction('DELETE_SUBTASK');
        if (deleteSubMatch) {
          try {
            const data = parseActionData(deleteSubMatch.data);
            if (data && data.goalId && data.subTaskId) {
              await deleteSubTask(data.goalId, data.subTaskId);
              cleanResponse = cleanResponse.replace(deleteSubMatch.regex, '').trim();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            }
          } catch (e) { console.error("Delete Subtask Error:", e); }
        }

        // Karanlık Mod (Dark Mode) Aksiyonu
        const darkMatch = findAction('SET_DARK_MODE');
        if (darkMatch) {
          try {
            const data = parseActionData(darkMatch.data);
            if (data && data.isDark !== undefined) {
              setIsDarkMode(data.isDark);
              cleanResponse = cleanResponse.replace(darkMatch.regex, '').trim();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          } catch (e) { console.error("Set Dark Mode Error:", e); }
        }

        // Tema (Theme) Aksiyonu
        const themeMatch = findAction('SET_APP_THEME');
        if (themeMatch) {
          try {
            const data = parseActionData(themeMatch.data);
            if (data && data.themeId) {
              setThemeId(data.themeId);
              cleanResponse = cleanResponse.replace(themeMatch.regex, '').trim();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          } catch (e) { console.error("Set Theme Error:", e); }
        }

        // Dil (Language) Aksiyonu
        const langMatch = findAction('SET_LANGUAGE');
        if (langMatch) {
          try {
            const data = parseActionData(langMatch.data);
            if (data && data.lang) {
              setLanguage(data.lang);
              cleanResponse = cleanResponse.replace(langMatch.regex, '').trim();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          } catch (e) { console.error("Set Language Error:", e); }
        }

        // Ses (Sounds) Aksiyonu
        const soundsMatch = findAction('SET_SOUNDS');
        if (soundsMatch) {
          try {
            const data = parseActionData(soundsMatch.data);
            if (data && data.enabled !== undefined) {
              setSoundsEnabled(data.enabled);
              cleanResponse = cleanResponse.replace(soundsMatch.regex, '').trim();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          } catch (e) { console.error("Set Sounds Error:", e); }
        }

        // Verileri Sıfırlama (Reset All Data) Aksiyonu
        if (response.includes('[ACTION:RESET_ALL_DATA]')) {
          cleanResponse = cleanResponse.replace('[ACTION:RESET_ALL_DATA]', '').trim();
          Alert.alert(
            t('settings.dangerZone.clearDataTitle') || "Reset All Data",
            t('settings.dangerZone.clearDataDescription') || "Are you sure you want to delete all goals and reset settings? This cannot be undone.",
            [
              { text: t('common.cancel'), style: 'cancel' },
              { 
                text: t('common.delete'), 
                style: 'destructive',
                onPress: async () => {
                  await clearGoals();
                  resetLanguage();
                  setIsDarkMode(true);
                  setThemeId('default');
                  clearChatMessages();
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  router.replace('/');
                }
              }
            ]
          );
        }

        // Ortam Sesi (Ambient Sound) Aksiyonu
        const currentAmbientMatch = findAction('SET_AMBIENT');
        if (currentAmbientMatch) {
          try {
            const data = parseActionData(currentAmbientMatch.data);
            if (data && data.soundId) {
              setAmbientSound(data.soundId);
              cleanResponse = cleanResponse.replace(currentAmbientMatch.regex, '').trim();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          } catch (e) { console.error("Set Ambient Error:", e); }
        }

        // Veri Dışa Aktarma (Export Data) Aksiyonu
        if (response.includes('[ACTION:EXPORT_DATA]')) {
          try {
            const data = exportData();
            const jsonString = dataToJSON(data);
            const fileName = `focustabs-backup-${new Date().toISOString().split("T")[0]}.json`;
            const filePath = `${FileSystem.documentDirectory}${fileName}`;
            
            await FileSystem.writeAsStringAsync(filePath, jsonString);
            const canShare = await Sharing.isAvailableAsync();
            if (canShare) {
              await Sharing.shareAsync(filePath);
            }
            cleanResponse = cleanResponse.replace('[ACTION:EXPORT_DATA]', '').trim();
          } catch (e) { console.error("Export Error:", e); }
        }

        // Yedekleme Ayarları (Open Backup Settings) Aksiyonu
        if (response.includes('[ACTION:OPEN_BACKUP_SETTINGS]')) {
          cleanResponse = cleanResponse.replace('[ACTION:OPEN_BACKUP_SETTINGS]', '').trim();
          setTimeout(() => {
            router.push('/backup-settings');
          }, 5000);
        }

        // Genel Yönlendirme (Navigate) Aksiyonu
        const navigateMatch = findAction('NAVIGATE');
        if (navigateMatch) {
          try {
            const data = parseActionData(navigateMatch.data);
            if (data && data.route) {
              cleanResponse = cleanResponse.replace(navigateMatch.regex, '').trim();
              setTimeout(() => {
                router.push(data.route as any);
              }, 5000);
            }
          } catch (e) { console.error("Navigate Action Error:", e); }
        }

        // Uygulamayı Değerlendir (Rate App) Aksiyonu
        if (response.includes('[ACTION:RATE_APP]')) {
          cleanResponse = cleanResponse.replace('[ACTION:RATE_APP]', '').trim();
          const playStoreUrl = "https://play.google.com/store/apps/details?id=com.melihcandemir.focustabs";
          Linking.canOpenURL(playStoreUrl).then((supported) => {
            if (supported) Linking.openURL(playStoreUrl);
          });
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }

        // Chat Geçmişini Sil (Clear Chat) Aksiyonu
        let clearChatActionTriggered = false;
        const clearChatMatch = findAction('CLEAR_CHAT');
        if (clearChatMatch) {
          cleanResponse = cleanResponse.replace(clearChatMatch.regex, '').trim();
          setClearChatAlertVisible(true);
          clearChatActionTriggered = true;
        }

        // Zen Mode Aksiyonu
        const zenMatch = findAction('SET_ZEN_MODE');
        if (zenMatch) {
          try {
            const data = parseActionData(zenMatch.data);
            if (data && data.enabled !== undefined) {
              setIsZenMode(data.enabled);
              cleanResponse = cleanResponse.replace(zenMatch.regex, '').trim();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          } catch (e) { console.error("Zen Mode Action Error:", e); }
        }

        // System Prompt Aksiyonu
        const promptMatch = findAction('SET_SYSTEM_PROMPT');
        if (promptMatch) {
          try {
            const data = parseActionData(promptMatch.data);
            if (data && data.prompt) {
              setCustomSystemPrompt(data.prompt);
              cleanResponse = cleanResponse.replace(promptMatch.regex, '').trim();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          } catch (e) { console.error("System Prompt Action Error:", e); }
        }
        
        // Power Mode Aksiyonu
        const powerModeMatch = findAction('SET_POWER_MODE');
        if (powerModeMatch) {
          try {
            const data = parseActionData(powerModeMatch.data);
            if (data && data.enabled !== undefined) {
              setUnlimitedGoalsEnabled(data.enabled);
              cleanResponse = cleanResponse.replace(powerModeMatch.regex, '').trim();
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          } catch (e) { console.error("Power Mode Action Error:", e); }
        }

        if (!clearChatActionTriggered) {
          const aiMessage: ChatMessage = {
            id: (Date.now() + 1).toString(),
            text: cleanResponse,
            role: 'model',
            timestamp: Date.now(),
          };
          addChatMessage(aiMessage);
          playChatSound('receive');
        }
      } else {
        // Boş yanıt gelirse hata mesajı göster (throw etmeden)
        const errorMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          text: t('settings.ai.chat.error'),
          role: 'model',
          timestamp: Date.now(),
        };
        addChatMessage(errorMessage);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    } catch (error) {
      console.error("Chat Error:", error);
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        text: t('settings.ai.chat.error'),
        role: 'model',
        timestamp: Date.now(),
      };
      addChatMessage(errorMessage);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsLoading(false);
    }
  };

  const clearChat = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setClearChatAlertVisible(true);
  };

  const toggleSelection = (id: string) => {
    if (id === 'welcome') return;
    
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedIds(prev => {
      if (prev.includes(id)) {
        const next = prev.filter(item => item !== id);
        if (next.length === 0) setIsSelectionMode(false);
        return next;
      }
      return [...prev, id];
    });
  };

  const clearSelection = () => {
    setIsSelectionMode(false);
    setSelectedIds([]);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleDeleteMessage = (id: string) => {
    if (id === 'welcome') return;
    
    if (isSelectionMode) {
      toggleSelection(id);
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsSelectionMode(true);
    setSelectedIds([id]);
  };

  const confirmDeleteSelected = () => {
    if (selectedIds.length === 0) return;
    
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setDeleteMessageAlertVisible(true);
  };

  const speaker = (role: ChatMessage['role']) => t(role === 'user' ? 'settings.ai.chat.you' : 'settings.ai.chat.title');

  const handleCopySelected = async () => {
    if (selectedIds.length === 0) return;
    
    // Filtreleme yapıp sıralayarak metni birleştir (welcome mesajını hariç tut)
    const selectedMessages = displayMessages
      .filter(m => selectedIds.includes(m.id) && m.id !== 'welcome')
      .sort((a, b) => a.timestamp - b.timestamp);
    
    const combinedText = selectedMessages
      .map(m => `${speaker(m.role)}: ${m.text}`)
      .join('\n\n');
    
    await Clipboard.setStringAsync(combinedText);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    
    // Seçimi temizle
    setIsSelectionMode(false);
    setSelectedIds([]);
  };

  const handleSelectAll = () => {
    const allIds = displayMessages
      .filter(m => m.id !== 'welcome')
      .map(m => m.id);
    
    if (selectedIds.length === allIds.length) {
      setSelectedIds([]);
      setIsSelectionMode(false);
    } else {
      setSelectedIds(allIds);
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isSelected = selectedIds.includes(item.id);
    const canSelect = item.id !== 'welcome';
    return (
      <Pressable
        onLongPress={() => handleDeleteMessage(item.id)}
        onPress={isSelectionMode ? () => toggleSelection(item.id) : undefined}
        accessibilityHint={canSelect ? t('settings.ai.chat.selectHint') : undefined}
        accessibilityState={isSelectionMode ? { selected: isSelected } : undefined}
        style={[styles.message, { borderColor: d.line }, isSelected && { backgroundColor: d.panel }]}
      >
        <View style={styles.speaker}>
          <Text style={[styles.name, { color: d.sub }]}>{speaker(item.role)}</Text>
          {isSelectionMode && canSelect && <Tick on={isSelected} size={24} />}
        </View>
        <MarkdownText content={item.text} baseColor={d.ink} style={styles.text} />
      </Pressable>
    );
  };

  const action = (label: string, onPress: () => void, color = d.ink) => (
    <Pressable key={label} onPress={onPress} accessibilityRole="button" style={styles.action}>
      <Text style={[styles.name, { color }]}>{label}</Text>
    </Pressable>
  );

  return (
    <KeyboardSpace style={[styles.flex, { backgroundColor: d.body }]}>
      <ScreenHeader
        title={isSelectionMode ? t('settings.ai.chat.selected', { count: selectedIds.length }) : t('settings.ai.chat.title')}
        right={isSelectionMode ? (
          <>
            {action(t('settings.ai.chat.all'), handleSelectAll)}
            {action(t('settings.ai.chat.copy'), handleCopySelected)}
            {action(t('common.delete'), confirmDeleteSelected, d.danger)}
            {action(t('common.cancel'), clearSelection)}
          </>
        ) : chatMessages.length > 0 && action(t('settings.ai.chat.clear'), clearChat)}
      />

      {!hasCoach ? (
        <View style={styles.empty}>
          <Note>{t('settings.ai.chat.noApiKey')}</Note>
          <Key accent label={t('settings.ai.providers.title')} onPress={() => router.push('/providers')} style={styles.setup} />
        </View>
      ) : (
        <>
          <View style={styles.flex}>
            <FlatList
              ref={flatListRef}
              data={displayMessages}
              renderItem={renderMessage}
              keyExtractor={item => item.id}
              onContentSizeChange={() => {
                if (!showScrollToBottom) flatListRef.current?.scrollToEnd({ animated: true });
              }}
              onLayout={() => flatListRef.current?.scrollToEnd({ animated: true })}
              onScroll={handleScroll}
              scrollEventThrottle={16}
              keyboardDismissMode="on-drag"
            />
            {showScrollToBottom && (
              <Key tight label={t('settings.ai.chat.latest')} onPress={scrollToBottom} height={48} style={styles.latest}>
                <ChevronDown size={20} color={d.ink} />
              </Key>
            )}
          </View>

          {isLoading && (
            <View style={styles.typing} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color={d.sub} />
              <Text style={[styles.name, { color: d.sub }]}>{t('settings.ai.chat.typing')}</Text>
            </View>
          )}

          <View style={[styles.composer, { borderColor: d.line }]}>
            <TextInput
              style={[styles.input, { color: d.ink, backgroundColor: d.panel, borderColor: d.line }]}
              placeholder={t('settings.ai.chat.placeholder')}
              accessibilityLabel={t('settings.ai.chat.placeholder')}
              placeholderTextColor={d.sub}
              selectionColor={d.accent}
              value={inputText}
              onChangeText={setInputText}
              multiline
              maxLength={500}
            />
            <Key
              accent
              tight
              label={t('settings.ai.chat.send')}
              onPress={handleSend}
              disabled={!inputText.trim() || isLoading}
              height={54}
              style={styles.send}
            />
          </View>
        </>
      )}

      <CustomAlert
        visible={clearChatAlertVisible}
        title={t('settings.ai.chat.clearHistoryTitle')}
        message={t('settings.ai.chat.clearHistoryDescription')}
        type="danger"
        confirmText={t('common.delete')}
        cancelText={t('common.cancel')}
        onConfirm={() => {
          clearChatMessages();
          setClearChatAlertVisible(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }}
        onCancel={() => setClearChatAlertVisible(false)}
      />
      <CustomAlert
        visible={deleteMessageAlertVisible}
        title={t('common.delete')}
        message={selectedIds.length > 1 ? t('settings.ai.chat.deleteMultipleConfirm', { count: selectedIds.length }) : t('settings.ai.chat.deleteMessageConfirm')}
        type="danger"
        confirmText={t('common.delete')}
        cancelText={t('common.cancel')}
        onConfirm={() => {
          deleteChatMessages(selectedIds);
          setIsSelectionMode(false);
          setSelectedIds([]);
          setDeleteMessageAlertVisible(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }}
        onCancel={() => {
          setDeleteMessageAlertVisible(false);
        }}
      />
    </KeyboardSpace>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  message: { paddingHorizontal: space.l, paddingVertical: space.m, borderBottomWidth: 1 },
  speaker: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 24, marginBottom: 2 },
  name: { fontFamily: font.bold, fontSize: type.label },
  text: { fontFamily: font.regular, fontSize: type.body, lineHeight: 25 },
  action: { minHeight: 48, paddingLeft: space.m, justifyContent: 'center' },
  empty: { paddingHorizontal: space.l, gap: space.l },
  setup: { alignSelf: 'flex-start', minWidth: 180 },
  latest: { position: 'absolute', right: space.l, bottom: space.m, width: 48 },
  typing: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.l, paddingVertical: space.m },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s, padding: space.m, borderTopWidth: 1 },
  input: {
    flex: 1, minHeight: 50, maxHeight: 130, borderWidth: 1, borderRadius: radius, paddingHorizontal: space.m, paddingVertical: 12,
    fontFamily: font.regular, fontSize: type.body,
  },
  send: { width: 92 },
});

export default AIChatScreen;
