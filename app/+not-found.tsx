import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Screen } from "../src/components/Screen";
import { Key } from "../src/components/device/Key";

export default function NotFoundScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Screen back title={t("notFound.title")}>
      <Key accent label={t("tabs.goals")} onPress={() => router.replace("/")} />
    </Screen>
  );
}
