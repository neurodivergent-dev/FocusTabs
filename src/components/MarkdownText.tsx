import React, { useState } from 'react';
import { Text, StyleSheet, TextStyle, View, Image, TouchableOpacity, Modal, SafeAreaView, Dimensions } from 'react-native';
import { useAIStore } from '../store/aiStore';
import { useTranslation } from 'react-i18next';
import { X, ZoomIn } from 'lucide-react-native';
import { font, radius, type } from '../constants/design';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface MarkdownTextProps {
  content: string;
  style?: TextStyle;
  baseColor?: string;
}

/**
 * Gemini'den gelen Markdown yapılarını (**bold**, *italic*, listeler) destekleyen hafif bir bileşen.
 */
export const MarkdownText: React.FC<MarkdownTextProps> = ({ content, style, baseColor }) => {
  const lines = content.split('\n');
  const { t } = useTranslation();
  const { pollinationsApiKey } = useAIStore();
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const renderStyledText = (text: string, key: string | number) => {
    // Bold ve Italic için regex (önce bold, sonra italic)
    // **bold** or *italic*
    const parts = text.split(/(\*\*.*?\*\*|\*.*?\*)/g);

    return (
      <Text key={key} style={[style, { color: baseColor }]}>
        {parts.map((part, index) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <Text key={index} style={styles.bold}>
                {part.substring(2, part.length - 2)}
              </Text>
            );
          }
          if (part.startsWith('*') && part.endsWith('*')) {
            return (
              <Text key={index} style={styles.italic}>
                {part.substring(1, part.length - 1)}
              </Text>
            );
          }
          return part;
        })}
      </Text>
    );
  };

  return (
    <View style={styles.container}>
      {lines.map((line, index) => {
        const trimmedLine = line.trim();
        
        // Liste elemanı kontrolü (* veya -)
        if (trimmedLine.startsWith('* ') || trimmedLine.startsWith('- ')) {
          return (
            <View key={index} style={styles.listRow}>
              <Text style={[style, { color: baseColor, marginRight: 6 }]}>•</Text>
              <View style={styles.listContent}>
                {renderStyledText(trimmedLine.substring(2), index)}
              </View>
            </View>
          );
        }

        // Boş satır
        if (trimmedLine === '') {
          return <View key={index} style={{ height: 8 }} />;
        }

        // Görüntü (Image) kontrolü: [IMAGE:prompt]
        const imageRegex = /\[IMAGE:(.*?)\]/;
        const imageMatch = line.match(imageRegex);
        
        if (imageMatch) {
          const rawPrompt = imageMatch[1].trim();
          const cleanLine = line.replace(imageRegex, '').trim();
          const encodedPrompt = encodeURIComponent(rawPrompt);
          
          // Stable seed
          const seed = rawPrompt.split('').reduce((acc, char) => acc + (char.charCodeAt(0) * 31), 0) % 100000;
          
          // The description leaves the device only when the user has added a key
          const imageUrl = `https://gen.pollinations.ai/image/${encodedPrompt}?width=800&height=800&seed=${seed}&model=flux&nologo=true&key=${pollinationsApiKey}`;
          
          return (
            <View key={index} style={styles.lineContent}>
              {cleanLine !== '' && renderStyledText(cleanLine, `text-${index}`)}
              <TouchableOpacity 
                style={styles.imageContainer}
                onPress={() => setPreviewImage(imageUrl)}
                disabled={!pollinationsApiKey}
                accessibilityRole="imagebutton"
                accessibilityLabel={rawPrompt}
                activeOpacity={0.9}
              >
                {pollinationsApiKey ? (
                  <Image source={{ uri: imageUrl }} style={styles.image} resizeMode="cover" />
                ) : (
                  <View style={styles.keyOverlay}>
                    <Text style={styles.keyWarningText}>{t('settings.ai.imageNeedsKey')}</Text>
                  </View>
                )}
                {pollinationsApiKey && (
                  <View style={styles.zoomButton}>
                    <ZoomIn size={16} color="#FFFFFF" strokeWidth={2.5} />
                  </View>
                )}
              </TouchableOpacity>
              <Text style={[styles.imagePromptOuter, { color: baseColor }]}>{rawPrompt}</Text>
            </View>
          );
        }

        // Normal satır
        return renderStyledText(line, index);
      })}

      <Modal
        visible={!!previewImage}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setPreviewImage(null)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <TouchableOpacity 
            style={styles.modalCloseButton}
            onPress={() => setPreviewImage(null)}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
          >
            <X size={28} color="#FFFFFF" />
          </TouchableOpacity>
          
          <View style={styles.modalImageContainer}>
            <Image 
              source={{ uri: previewImage || undefined }}
              style={styles.modalImage}
              resizeMode="contain"
            />
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  bold: {
    fontFamily: font.bold,
  },
  italic: {
    fontStyle: 'italic',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  listContent: {
    flex: 1,
  },
  lineContent: {
    width: '100%',
    marginVertical: 4,
  },
  imageContainer: {
    marginVertical: 8,
    borderRadius: radius,
    overflow: 'hidden',
    backgroundColor: '#000000',
    minHeight: 250,
    width: '100%',
  },
  image: {
    width: '100%',
    aspectRatio: 1, // Standard square format
  },
  imagePromptOuter: {
    fontFamily: font.regular,
    fontSize: type.label,
  },
  zoomButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 8,
    padding: 6,
  },
  keyOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyWarningText: {
    color: '#FFFFFF',
    fontSize: type.label,
    fontFamily: font.bold,
    textAlign: 'center',
    padding: 20,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseButton: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    padding: 10,
  },
  modalImageContainer: {
    width: SCREEN_WIDTH,
    height: SCREEN_WIDTH,
  },
  modalImage: {
    width: '100%',
    height: '100%',
  },
});
