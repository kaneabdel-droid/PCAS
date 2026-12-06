import crypto from 'crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { getAdminPartage, estEmailAdminPartage } from '@/utils/supabase/admin-identity'
import { createClient } from '@/utils/supabase/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

let cachedPrivateKey: crypto.KeyObject | null = null
let cachedPrivateKeyRaw: string | null = null

function base64UrlEncode(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function getPrivateKey(): crypto.KeyObject {
  const jwkRaw = process.env.PCAS_LICENSE_PRIVATE_KEY_JWK?.trim()
  if (!jwkRaw) {
    throw new Error(
      'Variable d’environnement PCAS_LICENSE_PRIVATE_KEY_JWK manquante sur le serveur (ajoutez-la dans Vercel → Settings → Environment Variables puis redéployez).'
    )
  }
  if (cachedPrivateKey && cachedPrivateKeyRaw === jwkRaw) return cachedPrivateKey
  const jwk = JSON.parse(jwkRaw) as crypto.JsonWebKey
  cachedPrivateKey = crypto.createPrivateKey({ key: jwk, format: 'jwk' })
  cachedPrivateKeyRaw = jwkRaw
  return cachedPrivateKey
}

async function isAuthorizedAdmin(): Promise<boolean> {
  const shared = await getAdminPartage().catch(() => null)
  if (estEmailAdminPartage(shared?.email)) return true
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (estEmailAdminPartage(user?.email)) return true
    if (user?.id) {
      const { data: profile } = await supabase.from('utilisateurs').select('role').eq('id', user.id).maybeSingle()
      if (profile?.role === 'administrateur') return true
    }
  } catch {
    // ignore
  }
  return false
}

export async function POST(request: NextRequest) {
  try {
    if (!(await isAuthorizedAdmin())) {
      return NextResponse.json({ error: 'Non autorisé — accès administrateur requis.' }, { status: 401 })
    }

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Requête JSON invalide.' }, { status: 400 })
    }

    const kind = body.kind === 'update' ? 'update' : 'license'

    if (kind === 'update') {
      const version = String(body.version || '').trim()
      const notes = String(body.notes || '').trim()
      if (!version) return NextResponse.json({ error: 'Indiquez le numéro de version (ex: 1.1.0).' }, { status: 400 })

      const payload = {
        type: 'update',
        v: version,
        notes: notes || `Mise à jour PCAS Local v${version}`,
        url: null,
        iat: new Date().toISOString().slice(0, 10),
      }
      const privateKey = getPrivateKey()
      const payloadB64 = base64UrlEncode(Buffer.from(JSON.stringify(payload), 'utf8'))
      const sigBuf = crypto.sign('sha256', Buffer.from(payloadB64, 'utf8'), { key: privateKey, dsaEncoding: 'ieee-p1363' })
      return NextResponse.json({ success: true, updateCode: `PCASUPD-${payloadB64}.${base64UrlEncode(sigBuf)}`, payload })
    }

    const orgName = String(body.orgName || '').trim()
    const maxDevices = Math.max(1, Math.min(500, parseInt(String(body.maxDevices || '5'), 10) || 5))
    const status = body.status === 'suspended' ? 'suspended' : 'full'
    const boundDeviceHash = String(body.boundDeviceHash || '').trim() || null
    const existingLicenseId = String(body.licenseId || '').trim()

    if (!orgName) return NextResponse.json({ error: "Le nom de l'organisation / bénéficiaire est obligatoire." }, { status: 400 })

    // Licence PCAS Local : illimitée et 100 % gratuite (0 FCFA)
    const payload = {
      v: 1,
      id: existingLicenseId || `PCAS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      gie: orgName,
      tier: 'premium',
      maxDevices,
      pay: status,
      total: 0,
      paid: 0,
      rem: 0,
      due: null,
      dev: boundDeviceHash,
      iat: new Date().toISOString().slice(0, 10),
    }

    const privateKey = getPrivateKey()
    const payloadB64 = base64UrlEncode(Buffer.from(JSON.stringify(payload), 'utf8'))
    const sigBuf = crypto.sign('sha256', Buffer.from(payloadB64, 'utf8'), { key: privateKey, dsaEncoding: 'ieee-p1363' })
    const licenseKey = `PCAS-${payloadB64}.${base64UrlEncode(sigBuf)}`

    return NextResponse.json({ success: true, licenseKey, payload })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erreur lors de la signature de la clé.' },
      { status: 500 }
    )
  }
}

