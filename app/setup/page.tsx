'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Database, ShieldCheck, UserRound } from 'lucide-react';

type SetupStatus = {
  ok: boolean;
  dataDir: string;
  configured: boolean;
  config: { myNicknames: string[]; privacyConfirmed: boolean; setupCompleted: boolean };
  checks: { wxInstalled: boolean; wxDaemonRunning: boolean; wxDaemonPid: number | null; deepseekConfigured: boolean };
};

export default function SetupPage() {
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [names, setNames] = useState('');
  const [privacyConfirmed, setPrivacyConfirmed] = useState(false);
  const [deepseekOk, setDeepseekOk] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch('/api/setup', { cache: 'no-store' });
      const json = (await res.json()) as SetupStatus;
      setStatus(json);
      setNames(json.config.myNicknames.join(', '));
      setPrivacyConfirmed(json.config.privacyConfirmed);
    })();
    fetch('/api/setup/check-deepseek', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => setDeepseekOk(!!j.ok))
      .catch(() => setDeepseekOk(false));
  }, []);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/setup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          myNicknames: names.split(',').map((name) => name.trim()).filter(Boolean),
          privacyConfirmed,
          setupCompleted: true,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? '保存失败');
      window.location.href = '/';
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-amber-50/30 px-6 py-12 text-gray-800">
      <div className="mx-auto max-w-2xl">
        <div className="text-xs uppercase tracking-wide text-gray-500">Heartbeat Setup</div>
        <h1 className="mt-2 text-2xl font-light">配置心电图</h1>
        <p className="mt-3 text-sm leading-relaxed text-gray-600">
          心电图是本地私聊情感工具，帮你看见关系里谁让你温暖、谁让你消耗。首次使用前请确认下面几项。
        </p>

        {deepseekOk === false && (
          <div className="mt-6 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <div>
              <div className="font-medium">DeepSeek API key 未配置</div>
              <div className="mt-1 text-xs text-red-600">
                请编辑项目根目录的 <code className="rounded bg-red-100 px-1">.env.local</code>，把
                <code className="mx-1 rounded bg-red-100 px-1">DEEPSEEK_API_KEY</code> 设为你的 key，然后重启 dev server。
              </div>
            </div>
          </div>
        )}
        {deepseekOk === true && (
          <div className="mt-6 flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
            <CheckCircle2 size={16} />
            <span>DeepSeek API key 已配置</span>
          </div>
        )}

        <section className="mt-6 rounded-md border border-amber-200 bg-amber-50/60 p-5">
          <div className="flex items-center gap-2 text-sm font-medium text-amber-900">
            <ShieldCheck size={15} />
            隐私告知
          </div>
          <p className="mt-3 text-sm leading-relaxed text-amber-900/80">
            心电图会把你的私聊内容发送到 DeepSeek 服务器进行 AI 分析。请确认你能接受。如不想接受，请改用本地 Ollama 方案（暂不支持）。
          </p>
          <p className="mt-2 text-xs leading-relaxed text-amber-900/70">
            本地数据存于 <code className="rounded bg-amber-100 px-1">{status?.dataDir ?? '~/.heartbeat'}</code>，不会上传到第三方。只有调用 AI 评分/事件抽取时，对应私聊片段会发到 DeepSeek。
          </p>
          <label className="mt-4 flex items-start gap-2 text-sm leading-relaxed text-amber-900">
            <input
              className="mt-1"
              type="checkbox"
              checked={privacyConfirmed}
              onChange={(e) => setPrivacyConfirmed(e.target.checked)}
            />
            <span>我已理解并接受上述说明。</span>
          </label>
        </section>

        <section className="mt-4 rounded-md border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm font-medium text-gray-800">
            <UserRound size={15} />
            你的微信名
          </div>
          <label className="mt-2 block text-xs text-gray-500">多个名称用英文逗号分隔。用来识别哪些消息是你发出的。</label>
          <input
            value={names}
            onChange={(e) => setNames(e.target.value)}
            placeholder="张三, San Zhang, zhangsan"
            className="mt-2 w-full rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-amber-400"
          />
          <p className="mt-2 text-xs text-gray-400">
            也可以通过 <code className="rounded bg-gray-100 px-1">.env.local</code> 的
            <code className="mx-1 rounded bg-gray-100 px-1">WECHAT_RADAR_MY_NAMES</code> 设置。
          </p>
        </section>

        <section className="mt-4 rounded-md border border-gray-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm font-medium text-gray-800">
            <Database size={15} />
            环境检查
          </div>
          <CheckRow label="wx-cli" ok={status?.checks.wxInstalled ?? false} detail={status?.checks.wxInstalled ? '已安装' : '未检测到 wx 命令'} />
          <CheckRow label="wx-daemon" ok={status?.checks.wxDaemonRunning ?? false} detail={status?.checks.wxDaemonRunning ? `运行中 PID ${status?.checks.wxDaemonPid ?? ''}` : '未运行'} />
          <CheckRow label="DeepSeek key" ok={status?.checks.deepseekConfigured ?? false} detail={status?.checks.deepseekConfigured ? '已配置' : '未配置'} />
        </section>

        {error && <div className="mt-4 text-sm text-red-600">{error}</div>}

        <div className="mt-6 flex justify-end gap-2">
          <button
            className="rounded-md border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
            onClick={() => (window.location.href = '/')}
          >
            稍后再说
          </button>
          <button
            className="rounded-md bg-amber-500 px-4 py-2 text-sm text-white shadow-sm hover:bg-amber-600 disabled:cursor-not-allowed disabled:bg-gray-300"
            disabled={busy || !privacyConfirmed}
            onClick={submit}
          >
            {busy ? '保存中…' : '完成 setup'}
          </button>
        </div>
      </div>
    </main>
  );
}

function CheckRow({ label, ok, detail }: { label: string; ok: boolean; detail: string }) {
  return (
    <div className="mt-3 flex items-center justify-between gap-3 text-sm">
      <span className="text-gray-600">{label}</span>
      <span className="flex min-w-0 items-center gap-1.5 text-right text-xs text-gray-500">
        <CheckCircle2 size={13} className={ok ? 'text-emerald-500' : 'text-gray-300'} />
        <span className="truncate">{detail}</span>
      </span>
    </div>
  );
}
