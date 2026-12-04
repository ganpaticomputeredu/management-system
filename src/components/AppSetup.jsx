import { useEffect, useState } from 'react';
import { BellRing, Download, Share, Smartphone, Send } from 'lucide-react';
import { currentSubscription, disablePush, enablePush, isIOS, isStandalone, pushSupported, testPush } from '../lib/push';
import { Badge, Button, Card, CardHeader, useToast } from './ui';

/** Install-as-app + phone notifications, shown in Settings. */
export default function AppSetup() {
  const toast = useToast();
  const [installEvt, setInstallEvt] = useState(null);
  const [installed, setInstalled] = useState(isStandalone());
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState('');
  const supported = pushSupported();
  const permission = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

  useEffect(() => {
    currentSubscription().then((s) => setSubscribed(Boolean(s))).catch(() => {});
    const onPrompt = (e) => {
      e.preventDefault();
      setInstallEvt(e);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async () => {
    if (!installEvt) return;
    installEvt.prompt();
    const { outcome } = await installEvt.userChoice;
    if (outcome === 'accepted') setInstalled(true);
    setInstallEvt(null);
  };

  const toggle = async () => {
    setBusy('toggle');
    try {
      if (subscribed) {
        await disablePush();
        setSubscribed(false);
        toast('Phone notifications turned off');
      } else {
        await enablePush();
        setSubscribed(true);
        toast('Phone notifications turned on');
      }
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy('');
    }
  };

  const test = async () => {
    setBusy('test');
    try {
      const r = await testPush();
      toast(`Test sent to ${r.sent} device${r.sent === 1 ? '' : 's'}`);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy('');
    }
  };

  return (
    <Card id="phone">
      <CardHeader title="Mobile app & notifications" subtitle="Use GCE Office like an app on the phone and get alerts for dues and follow-ups." />
      <div className="divide-y divide-slate-100">
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-3">
            <Smartphone className="mt-0.5 size-5 shrink-0 text-slate-400" />
            <div>
              <p className="text-sm font-medium text-slate-900">Install on this phone</p>
              {installed ? (
                <p className="text-sm text-slate-500">Installed — open it from the home screen icon.</p>
              ) : isIOS() ? (
                <p className="text-sm text-slate-500">
                  In Safari tap <Share className="inline size-4 align-text-bottom" /> <b>Share</b>, then <b>Add to Home Screen</b>.
                </p>
              ) : (
                <p className="text-sm text-slate-500">Adds a GCE Office icon to the home screen. Opens full-screen, like an app.</p>
              )}
            </div>
          </div>
          {installed ? (
            <Badge tone="green">Installed</Badge>
          ) : (
            installEvt && (
              <Button icon={Download} onClick={install}>
                Install app
              </Button>
            )
          )}
        </div>

        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-3">
            <BellRing className="mt-0.5 size-5 shrink-0 text-slate-400" />
            <div>
              <p className="text-sm font-medium text-slate-900">Phone notifications</p>
              <p className="text-sm text-slate-500">
                Every morning around 9 AM: fees due today or overdue, and enquiries to call back. Each item is notified only once.
                {!supported && (isIOS() && !installed ? ' On iPhone, install the app first (above), then turn this on from inside the app.' : ' Not supported in this browser.')}
                {permission === 'denied' && ' Notifications are blocked for this site — allow them in the phone settings.'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            {subscribed && (
              <Button variant="secondary" icon={Send} onClick={test} disabled={!!busy}>
                {busy === 'test' ? 'Sending…' : 'Test'}
              </Button>
            )}
            <Button variant={subscribed ? 'secondary' : 'primary'} onClick={toggle} disabled={!supported || !!busy || permission === 'denied'}>
              {busy === 'toggle' ? 'Please wait…' : subscribed ? 'Turn off' : 'Turn on'}
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
