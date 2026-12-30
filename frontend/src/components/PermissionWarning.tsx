import { uiText } from '@/i18n/text';
import React from 'react';
import { AlertTriangle, Mic, Speaker, RefreshCw } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { invoke } from '@tauri-apps/api/core';
import { useIsLinux } from '@/hooks/usePlatform';

interface PermissionWarningProps {
  micAccess: number;
  hasMicrophone: boolean;
  hasSystemAudio: boolean;
  onRecheck: () => void;
  isRechecking?: boolean;
}

export function PermissionWarning({
  micAccess,
  hasMicrophone,
  hasSystemAudio,
  onRecheck,
  isRechecking = false
}: PermissionWarningProps) {
  const [asking, setAsking] = React.useState(false);
  const isLinux = useIsLinux();

  // Don't show on Linux - permission handling is not needed
  if (isLinux) {
    return null;
  }

  // Don't show if both permissions are granted
  if (hasMicrophone && hasSystemAudio) {
    return null;
  }

  const isMacOS = navigator.userAgent.includes('Mac');

  const openMicrophoneSettings = async () => {
    if (isMacOS) {
      try {
        setAsking(true);
        if (micAccess === 0) await invoke('trigger_microphone_permission');
        else await invoke('open_system_settings', { preferencePane: 'Privacy_Microphone' });
      } catch (error) {
        console.error('Microphone access failed:', error);
        alert(uiText("Microphone check failed. Restart the app and retry."));
      } finally {
        setAsking(false);
        onRecheck();
      }
    }
  };

  const openScreenRecordingSettings = async () => {
    if (isMacOS) {
      try {
        await invoke('open_system_settings', { preferencePane: 'Privacy_ScreenCapture' });
      } catch (error) {
        console.error('Failed to open screen recording settings:', error);
      }
    }
  };

  return (
    <div className="max-w-md mb-4 space-y-3">
      {/* Combined Permission Warning - Show when either permission is missing */}
      {(!hasMicrophone || !hasSystemAudio) && (
        <Alert variant="destructive" className="border-amber-400 bg-amber-50">
          <AlertTriangle className="h-5 w-5 text-amber-600" />
          <AlertTitle className="text-amber-900 font-semibold">
            <div className="flex items-center gap-2">
              {!hasMicrophone && <Mic className="h-4 w-4" />}
              {!hasSystemAudio && <Speaker className="h-4 w-4" />}
              {!hasMicrophone && !hasSystemAudio ? uiText("Permissions Required") : !hasMicrophone ? uiText(isMacOS && micAccess === 3 ? "No microphone devices found" : "Check microphone access") : uiText("System Audio Permission Required")}
            </div>
          </AlertTitle>
          {/* Action Buttons */}
          <div className="mt-4 flex flex-wrap gap-2">
            {isMacOS && !hasMicrophone && (micAccess === 0 || micAccess === 2) && (
              <button
                disabled={asking} onClick={openMicrophoneSettings}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-md transition-colors"
              >
                <Mic className="h-4 w-4" />
                {uiText(micAccess === 0 ? "Request Microphone Access" : "Open Microphone Settings")}
              </button>
            )}
            {isMacOS && !hasSystemAudio && (
              <button
                onClick={openScreenRecordingSettings}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors"
              >
                <Speaker className="h-4 w-4" />
                {uiText("Open Screen Recording Settings")}
              </button>
            )}
            <button
              onClick={onRecheck}
              disabled={isRechecking}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-md transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${isRechecking ? 'animate-spin' : ''}`} />
              {uiText("Recheck")}
            </button>
          </div>
          <AlertDescription className="text-amber-800 mt-2">
            {/* Microphone Warning */}
            {!hasMicrophone && isMacOS && (
              <p>{uiText([
                "Click Request Microphone Access, then choose Allow in macOS.",
                "Microphone access is restricted. Check Screen Time or contact your administrator.",
                "Enable MeetNote Community in Privacy & Security → Microphone, then reopen the app.",
                "Access granted. Check Sound → Input and reconnect the microphone."
              ][micAccess] || "Microphone check failed. Restart the app and retry.")}</p>
            )}
            {!hasMicrophone && !isMacOS && (
              <>
                <p className="mb-3">
                  {uiText("MeetNote Community needs access to your microphone to record meetings. No microphone devices were detected.")}
                </p>
                <div className="space-y-2 text-sm mb-4">
                  <p className="font-medium">{uiText("Please check:")}</p>
                  <ul className="list-disc list-inside ml-2 space-y-1">
                    <li>{uiText("Your microphone is connected and powered on")}</li>
                    <li>{uiText("Microphone permission is granted in System Settings")}</li>
                    <li>{uiText("No other app is exclusively using the microphone")}</li>
                  </ul>
                </div>
              </>
            )}

            {/* System Audio Warning */}
            {!hasSystemAudio && (
              <>
                <p className="mb-3">
                  {hasMicrophone
                    ? uiText("System audio capture is not available. You can still record with your microphone, but computer audio won't be captured.")
                    : uiText("System audio capture is also not available.")}
                </p>
                {isMacOS && (
                  <div className="space-y-2 text-sm mb-4">
                    <p className="font-medium">{uiText("To enable system audio on macOS:")}</p>
                    <ul className="list-disc list-inside ml-2 space-y-1">
                      <li>{uiText("Install a virtual audio device (e.g., BlackHole 2ch)")}</li>
                      <li>{uiText("Grant Screen Recording permission to MeetNote Community")}</li>
                      <li>{uiText("Configure your audio routing in Audio MIDI Setup")}</li>
                    </ul>
                  </div>
                )}
              </>
            )}


          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
