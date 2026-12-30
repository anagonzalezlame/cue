import { LogIn, LogOut, Moon, RefreshCw, Sun } from 'lucide-react';
import type { AuthUserSummary, ThemeMode } from '../types.ts';
import { getBrowserTimeZone } from '../utils/episodes.ts';
import { BottomSheet } from './BottomSheet.tsx';

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  isCloudSyncAvailable: boolean;
  authUser: AuthUserSummary | null;
  authLoading: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  showCount: number;
  isRefreshing: boolean;
  onRefreshAll: () => void;
}

export function SettingsSheet({
  open,
  onClose,
  theme,
  onThemeChange,
  isCloudSyncAvailable,
  authUser,
  authLoading,
  authError,
  onSignIn,
  onSignOut,
  showCount,
  isRefreshing,
  onRefreshAll,
}: SettingsSheetProps) {
  const timeZone = getBrowserTimeZone();

  return (
    <BottomSheet open={open} onClose={onClose} title="Settings">
      <div className="space-y-6">
        {/* Theme */}
        <div>
          <p className="text-xs font-medium text-[#666666] dark:text-[#999999] mb-2">
            Appearance
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onThemeChange('light')}
              aria-pressed={theme === 'light'}
              className={`min-h-[44px] px-3 rounded-lg border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors ${
                theme === 'light'
                  ? 'bg-[#111111] text-[#FFFFFF] border-[#111111] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] dark:border-[#F5F5F5]'
                  : 'bg-[#FFFFFF] text-[#666666] border-[#E5E5E5] hover:text-[#111111] dark:bg-[#141414] dark:text-[#999999] dark:border-[#262626] dark:hover:text-[#F5F5F5]'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => onThemeChange('dark')}
              aria-pressed={theme === 'dark'}
              className={`min-h-[44px] px-3 rounded-lg border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors ${
                theme === 'dark'
                  ? 'bg-[#111111] text-[#FFFFFF] border-[#111111] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] dark:border-[#F5F5F5]'
                  : 'bg-[#FFFFFF] text-[#666666] border-[#E5E5E5] hover:text-[#111111] dark:bg-[#141414] dark:text-[#999999] dark:border-[#262626] dark:hover:text-[#F5F5F5]'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>Dark</span>
            </button>
          </div>
        </div>

        {/* Account & Cloud Sync */}
        <div className="pt-4 border-t border-[#E5E5E5] dark:border-[#262626]">
          <p className="text-xs font-medium text-[#666666] dark:text-[#999999] mb-2">
            Account & Cloud Sync
          </p>

          {!isCloudSyncAvailable ? (
            <div className="p-3.5 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FAFAFA] dark:bg-[#181818]">
              <p className="text-sm font-medium text-[#111111] dark:text-[#F5F5F5]">
                Local storage mode
              </p>
              <p className="text-xs text-[#666666] dark:text-[#999999] mt-1 leading-relaxed">
                Cloud sync unavailable: configure Firebase environment variables. Your shows and episode progress remain saved locally in this browser.
              </p>
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="mt-3 w-full min-h-[44px] px-4 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#EFEFEF] dark:bg-[#1F1F1F] text-[#888888] dark:text-[#666666] text-sm font-medium inline-flex items-center justify-center gap-2 cursor-not-allowed"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign in with Google</span>
              </button>
            </div>
          ) : authUser ? (
            <div className="p-3.5 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FAFAFA] dark:bg-[#181818]">
              <p className="text-sm font-semibold text-[#111111] dark:text-[#F5F5F5] truncate">
                {authUser.displayName || 'Signed in'}
              </p>
              {authUser.email && (
                <p className="text-xs text-[#666666] dark:text-[#999999] mt-0.5 truncate">
                  {authUser.email}
                </p>
              )}
              <p className="text-xs text-[#666666] dark:text-[#999999] mt-2">
                Your watchlist and episode progress sync automatically across devices.
              </p>
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignOut}
                className="mt-3 w-full min-h-[44px] px-4 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] text-sm font-medium text-[#111111] dark:text-[#F5F5F5] inline-flex items-center justify-center gap-2 hover:border-[#111111] dark:hover:border-[#F5F5F5] disabled:opacity-50 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="p-3.5 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FAFAFA] dark:bg-[#181818]">
              <p className="text-sm font-medium text-[#111111] dark:text-[#F5F5F5]">
                Saved on this device
              </p>
              <p className="text-xs text-[#666666] dark:text-[#999999] mt-1 leading-relaxed">
                Sign in with Google to back up your shows to the cloud and stay in sync across devices. Any locally tracked shows will merge automatically.
              </p>
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="mt-3 w-full min-h-[44px] px-4 rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-sm font-medium inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                <LogIn className="w-4 h-4" />
                <span>{authLoading ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
            </div>
          )}

          {authError && (
            <p className="mt-2 text-xs text-[#111111] dark:text-[#F5F5F5] font-medium">
              {authError}
            </p>
          )}
        </div>

        {/* Schedule & Timezone */}
        <div className="pt-4 border-t border-[#E5E5E5] dark:border-[#262626]">
          <p className="text-xs font-medium text-[#666666] dark:text-[#999999] mb-2">
            Schedule & Timezone
          </p>
          <div className="p-3.5 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FAFAFA] dark:bg-[#181818] space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#666666] dark:text-[#999999]">Local timezone</span>
              <span className="font-medium text-[#111111] dark:text-[#F5F5F5] tabular-nums">
                {timeZone}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#666666] dark:text-[#999999]">Tracked series</span>
              <span className="font-medium text-[#111111] dark:text-[#F5F5F5] tabular-nums">
                {showCount}
              </span>
            </div>
            <button
              type="button"
              disabled={isRefreshing || showCount === 0}
              onClick={onRefreshAll}
              className="w-full min-h-[44px] px-4 rounded-lg border border-[#E5E5E5] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#141414] text-sm font-medium text-[#111111] dark:text-[#F5F5F5] inline-flex items-center justify-center gap-2 hover:border-[#111111] dark:hover:border-[#F5F5F5] disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Refreshing Schedules...' : 'Refresh All Schedules'}</span>
            </button>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
