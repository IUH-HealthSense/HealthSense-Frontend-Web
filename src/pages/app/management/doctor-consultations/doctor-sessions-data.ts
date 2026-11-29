import { consultationApi } from "@/services"
import type {
  ConsultationSessionItem,
  DoctorConsultationOfferResponse,
  DoctorConsultationSessionResponse,
  DoctorDispatchStatusResponse,
} from "@/types/consultation"

export function readConsultationError(error: unknown, fallback: string): string {
  const err = error as { response?: { data?: { message?: string } }; message?: string }
  return err.response?.data?.message || err.message || fallback
}

function sortDoctorSessions(
  sessions: DoctorConsultationSessionResponse[]
): DoctorConsultationSessionResponse[] {
  return [...sessions].sort((a, b) => {
    const aActive = a.status === "ACTIVE" ? 1 : 0
    const bActive = b.status === "ACTIVE" ? 1 : 0
    if (aActive !== bActive) return bActive - aActive

    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0
    if (timeA !== timeB) return timeB - timeA
    return String(b.id).localeCompare(String(a.id), undefined, { numeric: true })
  })
}

export interface EnrichedDoctorSessionsResult {
  sessions: DoctorConsultationSessionResponse[]
  totalElements: number
  totalPages: number
  page: number
}

export async function fetchEnrichedDoctorSessions(
  pageNum: number,
  pageSize: number
): Promise<EnrichedDoctorSessionsResult> {
  const [doctorRes, mySessionsRes] = await Promise.allSettled([
    consultationApi.getDoctorSessions({ page: pageNum, size: pageSize }),
    consultationApi.listMySessions({ page: pageNum, size: pageSize }),
  ])

  const mySessionsMap = new Map<
    string,
    ConsultationSessionItem & { packageNameSnapshot?: string | null }
  >()
  if (mySessionsRes.status === "fulfilled" && mySessionsRes.value.data?.content) {
    for (const s of mySessionsRes.value.data.content) {
      mySessionsMap.set(String(s.id), s)
    }
  }

  const rawData: DoctorConsultationSessionResponse[] =
    doctorRes.status === "fulfilled" ? doctorRes.value.data?.content || [] : []

  const mergedData = rawData.map((session) => {
    const mySession = mySessionsMap.get(String(session.id))
    return {
      ...session,
      summaryClosureStatus: session.summaryClosureStatus || mySession?.summaryClosureStatus || null,
      summaryDueAt: session.summaryDueAt || mySession?.summaryDueAt || null,
      memberDisplayName:
        session.member?.displayName ||
        session.memberDisplayName ||
        mySession?.memberDisplayName ||
        null,
      packageNameSnapshot: session.packageNameSnapshot || mySession?.packageNameSnapshot || null,
      flowType: session.flowType || mySession?.flowType || undefined,
      meaningfulCareOccurred:
        session.meaningfulCareOccurred ?? mySession?.meaningfulCareOccurred ?? null,
    }
  })

  const completedToVerify = mergedData.filter(
    (s) =>
      s.status === "COMPLETED" &&
      s.summaryClosureStatus !== "SUMMARY_FINALIZED" &&
      s.summaryClosureStatus !== "FINALIZED"
  )

  if (completedToVerify.length > 0) {
    const summaryChecks = await Promise.allSettled(
      completedToVerify.map((s) => consultationApi.getDoctorFinalSummary(s.id))
    )

    summaryChecks.forEach((checkResult, idx) => {
      if (checkResult.status === "fulfilled" && checkResult.value.data) {
        const summary = checkResult.value.data
        const target = completedToVerify[idx]
        if (summary.status === "FINALIZED" || Boolean(summary.finalizedAt)) {
          target.summaryClosureStatus = "SUMMARY_FINALIZED"
        } else if (summary.status === "DRAFT" || summary.summary) {
          ;(target as DoctorConsultationSessionResponse & { hasDraft?: boolean }).hasDraft = true
        }
      }
    })
  }

  const sortedData = sortDoctorSessions(mergedData)
  const resData = doctorRes.status === "fulfilled" ? doctorRes.value.data : null

  return {
    sessions: sortedData,
    totalElements: resData?.totalElements ?? sortedData.length,
    totalPages: resData?.totalPages ?? 1,
    page: resData?.page ?? pageNum,
  }
}

export interface DispatchSnapshot {
  status: DoctorDispatchStatusResponse
  offer: DoctorConsultationOfferResponse | null
  offerResolved: boolean
}

export async function fetchDispatchSnapshot(): Promise<DispatchSnapshot> {
  const statusRes = await consultationApi.getDoctorDispatchStatus()
  let offer: DoctorConsultationOfferResponse | null = null
  let offerResolved = false

  try {
    const offerRes = await consultationApi.getDoctorCurrentOffer()
    offer = offerRes.data
    offerResolved = true
  } catch (err: unknown) {
    const error = err as { response?: { status?: number } }
    if (error.response?.status === 404) {
      offer = null
      offerResolved = true
    }
  }

  return { status: statusRes.data, offer, offerResolved }
}
