import { ButtonStyle } from "discord-api-types/v10";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { twJoin } from "tailwind-merge";
import type { BotProfile } from "~/api/EditorAPI";
import { SettingsModal } from "~/modals/SettingsModal";
import { Button } from "./Button";
import { CoolIcon } from "./icons/CoolIcon";
import { Logo } from "./icons/Logo";

interface HeaderProps {
  isComponentsV2: boolean;
  onModeSwitch: (toCV2: boolean) => void;
  standardDisabled?: boolean;
  profile?: BotProfile | null;
  embedded?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  isComponentsV2: isCV2,
  onModeSwitch,
  standardDisabled,
  profile,
  embedded = false,
}) => {
  const { t } = useTranslation();
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <div
      className={twJoin(
        "sticky top-0 left-0 z-20 w-full px-4 h-12 flex",
        embedded
          ? "bg-[linear-gradient(135deg,rgba(15,26,42,0.98),rgba(7,17,31,0.96))] border-b border-white/10 shadow-[0_12px_30px_rgba(0,0,0,0.24)]"
          : "bg-slate-50 dark:bg-[#1E1F22] border-2 border-slate-50 dark:border-[#1E1F22] shadow-md",
      )}
    >
      {!embedded ? <SettingsModal open={settingsOpen} setOpen={setSettingsOpen} /> : null}
      <div className="h-8 w-8 my-auto mr-4">
        {profile?.avatar_url ? (
          <img
            className="h-8 w-8 rounded-full object-cover"
            src={profile.avatar_url}
            alt={profile.username}
          />
        ) : (
          <Logo />
        )}
      </div>
      <div className={twJoin("grow flex overflow-x-auto items-center gap-2", embedded ? "" : "ltr:ml-6 rtl:mr-6")}>
        {!embedded ? (
          <Button
            className="my-auto"
            discordstyle={ButtonStyle.Secondary}
            onClick={() => setSettingsOpen(true)}
          >
            {t("settings")}
          </Button>
        ) : null}
        {/* Standard / Components V2 toggle */}
        <div
          className={twJoin(
            "flex ms-auto rounded-lg gap-0.5",
            embedded ? "border border-white/10 bg-white/5 p-1" : "bg-gray-200 dark:bg-gray-700 p-0.5",
          )}
        >
          <button
            type="button"
            className={twJoin(
              "px-3 py-1 rounded-md text-sm font-medium transition-colors",
              embedded
                ? !isCV2
                  ? "bg-[linear-gradient(135deg,#f3a545,#ffbf6a)] text-slate-950 shadow-[0_10px_24px_rgba(243,165,69,0.22)]"
                  : standardDisabled
                    ? "text-slate-600 cursor-not-allowed"
                    : "text-slate-300 hover:bg-orange-300/10 hover:text-orange-100"
                : !isCV2
                  ? "bg-white dark:bg-gray-600 shadow text-gray-900 dark:text-gray-100"
                  : standardDisabled
                    ? "text-gray-400 dark:text-gray-500 cursor-not-allowed"
                    : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600/50",
            )}
            disabled={standardDisabled}
            onClick={() => onModeSwitch(false)}
          >
            <CoolIcon icon="Text" className="mr-1" />
            Standard
          </button>
          <button
            type="button"
            className={twJoin(
              "px-3 py-1 rounded-md text-sm font-medium transition-colors",
              embedded
                ? isCV2
                  ? "bg-[linear-gradient(135deg,#f3a545,#ffbf6a)] text-slate-950 shadow-[0_10px_24px_rgba(243,165,69,0.22)]"
                  : "text-slate-300 hover:bg-orange-300/10 hover:text-orange-100"
                : isCV2
                  ? "bg-white dark:bg-gray-600 shadow text-gray-900 dark:text-gray-100"
                  : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600/50",
            )}
            onClick={() => onModeSwitch(true)}
          >
            <CoolIcon icon="Rows" className="mr-1" />
            Components V2
          </button>
        </div>
      </div>
    </div>
  );
};
