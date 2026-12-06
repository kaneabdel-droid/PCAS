'use client'

import { useState } from 'react'
import { KeyRound, Copy, Check, ShieldCheck, RefreshCw, Laptop, AlertTriangle } from 'lucide-react'

export default function LicencesClient({ hasSigningKey = true }: { hasSigningKey?: boolean }) {
  const [maxDevices, setMaxDevices] = useState<number>(5)
  const [status, setStatus] = useState<'full' | 'suspended'>('full')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ licenseKey: string; payload: any } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const [updLoading, setUpdLoading] = useState(false)
  const [updCode, setUpdCode] = useState<string | null>(null)
  const [updError, setUpdError] = useState<string | null>(null)
  const [updCopied, setUpdCopied] = useState(false)

  async function postApi(payload: Record<string, unknown>) {
    const res = await fetch('/api/admin/licences', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok) return { error: data?.error || `Erreur serveur (${res.status}).` }
    return data
  }

  async function handleGenerate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const fd = new FormData(e.currentTarget)
      const res = await postApi({
        kind: 'license',
        orgName: fd.get('orgName'),
        maxDevices,
        status,
        boundDeviceHash: fd.get('boundDeviceHash'),
        licenseId: fd.get('licenseId'),
      })
      if (res?.error) setError(res.error)
      else if (res?.licenseKey) setResult({ licenseKey: res.licenseKey, payload: res.payload })
    } finally {
      setLoading(false)
    }
  }

  async function handleGenerateUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setUpdLoading(true)
    setUpdError(null)
    setUpdCode(null)
    try {
      const fd = new FormData(e.currentTarget)
      const res = await postApi({ kind: 'update', version: fd.get('version'), notes: fd.get('notes') })
      if (res?.error) setUpdError(res.error)
      else if (res?.updateCode) setUpdCode(res.updateCode)
    } finally {
      setUpdLoading(false)
    }
  }

  async function copyText(text: string, isUpdate = false) {
    await navigator.clipboard.writeText(text)
    if (isUpdate) { setUpdCopied(true); setTimeout(() => setUpdCopied(false), 2000) }
    else { setCopied(true); setTimeout(() => setCopied(false), 2000) }
  }

  const inputClass =
    'mt-1 block w-full rounded-lg border border-surface-border bg-background px-3 py-2 text-sm text-foreground shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary'

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <KeyRound className="h-6 w-6 text-primary" />
          Licences Locales PCAS (Illimitées &amp; 100 % Gratuites)
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Émettez des clés cryptographiques ECDSA P-256 (`PCAS-...`) sans frais (0 FCFA), avec nombre de postes librement défini à l&apos;émission.
        </p>
      </div>

      {!hasSigningKey && (
        <div className="rounded-xl border border-warning/40 bg-warning/10 p-4 flex items-start gap-3 text-sm">
          <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Clé privée non configurée sur cet environnement</p>
            <p className="text-xs text-foreground-muted mt-1">
              Ajoutez <code className="font-mono">PCAS_LICENSE_PRIVATE_KEY_JWK</code> dans Vercel → Settings → Environment Variables puis redéployez.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <form onSubmit={handleGenerate} className="lg:col-span-3 rounded-xl border border-surface-border bg-surface p-6 space-y-4">
          <h2 className="text-base font-semibold">Émettre une clé gratuite illimitée PCAS Local</h2>
          <div>
            <label htmlFor="orgName" className="block text-sm font-medium">Organisation / Bénéficiaire *</label>
            <input id="orgName" name="orgName" type="text" required placeholder="Ex: Union des Producteurs de la Vallée" className={inputClass} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="maxDevices" className="block text-sm font-medium flex items-center gap-1.5">
                <Laptop className="h-4 w-4 text-primary" /> Nombre de postes autorisés *
              </label>
              <input id="maxDevices" name="maxDevices" type="number" min={1} max={500} required value={maxDevices} onChange={(e) => setMaxDevices(Math.max(1, Number(e.target.value) || 1))} className={inputClass} />
            </div>
            <div>
              <label htmlFor="status" className="block text-sm font-medium">Statut</label>
              <select id="status" value={status} onChange={(e) => setStatus(e.target.value as 'full' | 'suspended')} className={inputClass}>
                <option value="full">Gratuite illimitée (0 FCFA)</option>
                <option value="suspended">Suspension</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="boundDeviceHash" className="block text-sm font-medium">Empreinte appareil (optionnel)</label>
            <input id="boundDeviceHash" name="boundDeviceHash" type="text" placeholder="Laissez vide pour liaison auto au 1er appareil" className={inputClass} />
          </div>
          {error && <p className="rounded-lg bg-danger/10 border border-danger/30 p-3 text-sm text-danger">{error}</p>}
          <button type="submit" disabled={loading} className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50">
            {loading ? 'Signature cryptographique...' : 'Générer la clé gratuite signée'}
          </button>
        </form>

        <div className="lg:col-span-2 rounded-xl border border-surface-border bg-surface p-6">
          <h2 className="text-base font-semibold mb-3">Clé générée</h2>
          {result ? (
            <div className="space-y-4">
              <div className="rounded-lg p-3 text-xs font-medium bg-success/10 text-success border border-success/30 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Licence GRATUITE ILLIMITÉE ({result.payload.maxDevices} poste(s) — 0 FCFA)</span>
              </div>
              <textarea readOnly rows={5} value={result.licenseKey} className="w-full rounded-lg border border-surface-border bg-background p-3 font-mono text-xs break-all" />
              <button type="button" onClick={() => copyText(result.licenseKey)} className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-foreground text-background px-4 py-2 text-sm font-semibold">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Clé copiée !' : 'Copier la clé'}
              </button>
            </div>
          ) : (
            <p className="text-sm text-foreground-muted italic">Remplissez le formulaire pour générer une clé gratuite illimitée PCAS Local.</p>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-surface-border bg-surface p-6">
        <h2 className="text-base font-semibold flex items-center gap-2 mb-4">
          <RefreshCw className="h-5 w-5 text-primary" /> Code de Mise à Jour (PCAS Local)
        </h2>
        <form onSubmit={handleGenerateUpdate} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label htmlFor="version" className="block text-xs font-medium">Version cible *</label>
            <input id="version" name="version" type="text" required placeholder="Ex: 1.2.0" className={inputClass} />
          </div>
          <div>
            <label htmlFor="notes" className="block text-xs font-medium">Notes</label>
            <input id="notes" name="notes" type="text" placeholder="Améliorations livraisons..." className={inputClass} />
          </div>
          <button type="submit" disabled={updLoading} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">
            {updLoading ? 'Génération...' : 'Générer code MAJ'}
          </button>
        </form>
        {updError && <p className="mt-3 text-sm text-danger">{updError}</p>}
        {updCode && (
          <div className="mt-4 flex gap-2">
            <input readOnly value={updCode} className="flex-1 rounded-lg border border-surface-border bg-background px-3 py-2 font-mono text-xs" />
            <button type="button" onClick={() => copyText(updCode, true)} className="rounded-lg border border-surface-border px-3 py-2 text-xs font-semibold">
              {updCopied ? 'Copié' : 'Copier'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

