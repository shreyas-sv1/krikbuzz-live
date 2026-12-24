import { useEffect, useState } from "react";
import { apiFetch } from "../services/api";

interface Props {
  matchId: string;
  token: string | null;
  onRequireAuth: () => void;
}

// Convert VAPID public key to browser format
function decodeVapidKey(value: string) {
  const padding =
    "=".repeat((4 - value.length % 4) % 4);

  const base64 = (value + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const raw = atob(base64);

  const bytes = new Uint8Array(raw.length);

  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }

  return bytes;
}

export default function NotificationButton({
  matchId,
  token,
  onRequireAuth
}: Props) {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [registration, setRegistration] =
    useState<ServiceWorkerRegistration | null>(null);

  const supported =
    import.meta.env.PROD &&
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;

  useEffect(() => {
    if (!supported) return;

    let stopped = false;

    async function initialize() {
      try {
        const worker =
          await navigator.serviceWorker.ready;

        const subscription =
          await worker.pushManager.getSubscription();

        if (stopped) return;

        setRegistration(worker);
        setEnabled(Boolean(subscription));

      } catch {
        if (!stopped) {
          setError(
            "Unable to initialize notifications."
          );
        }
      }
    }

    void initialize();

    return () => {
      stopped = true;
    };

  }, [supported]);

  async function enableNotifications() {
    if (!token) {
      onRequireAuth();
      return;
    }

    if (!registration) return;

    setLoading(true);
    setError("");

    let createdSubscription:
      PushSubscription | null = null;

    try {
      // Permission is requested only after a click
      const permission =
        await Notification.requestPermission();

      if (permission !== "granted") {
        throw new Error(
          "Notification permission was not granted."
        );
      }

      const result = await apiFetch<{
        publicKey: string;
      }>(
        `/api/matches/${matchId}/push/public-key`
      );

      let subscription =
        await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription =
          await registration.pushManager.subscribe({
            userVisibleOnly: true,

            applicationServerKey:
              decodeVapidKey(result.publicKey)
          });

        createdSubscription = subscription;
      }

      await apiFetch(
        `/api/matches/${matchId}/push/subscribe`,
        {
          method: "POST",
          body: JSON.stringify(subscription.toJSON())
        },
        token
      );

      setEnabled(true);

    } catch (err) {
      if (createdSubscription) {
        await createdSubscription
          .unsubscribe()
          .catch(() => false);
      }

      setError(
        err instanceof Error
          ? err.message
          : "Unable to enable notifications."
      );

    } finally {
      setLoading(false);
    }
  }

  async function disableNotifications() {
    if (!registration) return;

    setLoading(true);
    setError("");

    try {
      const subscription =
        await registration.pushManager.getSubscription();

      if (subscription) {
        const endpoint = subscription.endpoint;

        const removed =
          await subscription.unsubscribe();

        if (!removed) {
          throw new Error(
            "Unable to disable this subscription."
          );
        }

        setEnabled(false);

        if (token) {
          try {
            await apiFetch(
              `/api/matches/${matchId}/push/unsubscribe`,
              {
                method: "POST",

                body: JSON.stringify({
                  endpoint
                })
              },
              token
            );
          } catch {
            setError(
              "Alerts are disabled on this browser. " +
              "Server cleanup is pending."
            );
          }
        }
      } else {
        setEnabled(false);
      }

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to disable notifications."
      );

    } finally {
      setLoading(false);
    }
  }

  if (!supported) {
    return null;
  }

  return (
    <section className="panel notification-panel">
      <div className="section-heading">
        <h2>🔔 Match alerts</h2>
      </div>

      <p className="muted">
        Receive alerts for wickets, half-centuries,
        centuries and five-wicket hauls.
      </p>

      <button
        type="button"

        className={
          enabled
            ? "secondary-button"
            : "primary-button"
        }

        disabled={loading || !registration}

        aria-pressed={enabled}

        onClick={() => {
          if (enabled) {
            void disableNotifications();
          } else {
            void enableNotifications();
          }
        }}
      >
        {loading
          ? "Please wait..."
          : enabled
            ? "🔕 Disable alerts"
            : "🔔 Enable notifications"}
      </button>

      {enabled && (
        <p className="muted" role="status">
          Alerts are enabled on this device.
        </p>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}