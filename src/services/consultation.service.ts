import axiosClient from "@/lib/axiosClient"
import type { ApiResponse, PageResponse } from "@/types/base"
import type {
  AcceptCareServiceAgreementRequest,
  AdminCreateConsultationSessionPayload,
  AdminListRequestsParams,
  ApproveConsultationRequestPayload,
  CareContinuitySummaryResponse,
  CareHistoryEpisodeResponse,
  CareServiceAgreementResponse,
  CareServicePackage,
  CloseConsultationPayload,
  ConfirmConsultationRequestPayload,
  ContinuationDecisionResponse,
  ConsultationFinalSummaryResponse,
  ConsultationMessageItem,
  ConsultationMessagePage,
  ConsultationParticipantItem,
  ConsultationPaymentAttemptItem,
  ConsultationPaymentResponse,
  ConsultationQueueStatisticsResponse,
  ConsultationRenewalResponse,
  ConsultationRequestItem,
  ConsultationRequestPage,
  ConsultationRequestResponse,
  ConsultationRequestReviewResponse,
  ConsultationSessionItem,
  ConsultationSessionPage,
  ConsultationSessionResponse,
  CreateCareServicePackagePayload,
  CreateConsultationRequestPayload,
  CreateFinalSummaryAddendumPayload,
  CreateQueueConsultationRequestPayload,
  CurrentQueueStateResponse,
  DecideConsultationRenewalPayload,
  DoctorCandidateResponse,
  DoctorCareProfilePayload,
  DoctorCareProfileResponse,
  DoctorConsultationDetailResponse,
  DoctorConsultationOfferResponse,
  DoctorConsultationSessionResponse,
  DoctorDispatchStatus,
  DoctorDispatchStatusResponse,
  DoctorRawArtifactResponse,
  DoctorScopedHealthRecordResponse,
  EpisodeHealthRecordAuthorizationResponse,
  UpdateDoctorAvailabilityPayload,
  FinalSummaryAddendumResponse,
  HealthRecordPage,
  RejectConsultationRequestPayload,
  RequestConsultationRenewalPayload,
  RequestSessionTerminationRequest,
  SendConsultationMessagePayload,
  SessionExtensionResponse,
  SubmitConsultationMoreInfoPayload,
  SubmitContinuationDecisionPayload,
  UpdateCareServicePackagePayload,
  UpsertConsultationFinalSummaryPayload,
} from "@/types/consultation"

type PageParams = {
  page?: number
  size?: number
}

export type AdminListSessionsParams = PageParams & {
  memberId?: number | string
}

export const consultationApi = {
  listMyHealthRecords(params: PageParams = {}) {
    return axiosClient.get<ApiResponse<HealthRecordPage>, ApiResponse<HealthRecordPage>>(
      "/api/health-records/my-records",
      { params }
    )
  },
  createRequest(payload: CreateConsultationRequestPayload) {
    return axiosClient.post<ApiResponse<ConsultationRequestItem>, ApiResponse<ConsultationRequestItem>>(
      "/api/consultation-requests",
      payload
    )
  },
  createQueueRequest(payload: CreateQueueConsultationRequestPayload) {
    return axiosClient.post<ApiResponse<ConsultationRequestResponse>, ApiResponse<ConsultationRequestResponse>>(
      "/api/consultation-requests",
      payload
    )
  },
  getCurrentQueueState() {
    return axiosClient.get<ApiResponse<CurrentQueueStateResponse>, ApiResponse<CurrentQueueStateResponse>>(
      "/api/consultation-requests/current"
    )
  },
  getQueueStatistics() {
    return axiosClient.get<ApiResponse<ConsultationQueueStatisticsResponse>, ApiResponse<ConsultationQueueStatisticsResponse>>(
      "/api/consultation-queue/statistics"
    )
  },
  listMyRequests(params: PageParams = {}) {
    return axiosClient.get<ApiResponse<ConsultationRequestPage>, ApiResponse<ConsultationRequestPage>>("/api/consultation-requests", {
      params,
    })
  },
  listAdminRequests(params: AdminListRequestsParams = {}) {
    return axiosClient.get<ApiResponse<ConsultationRequestPage>, ApiResponse<ConsultationRequestPage>>("/api/admin/consultation-requests", {
      params,
    })
  },
  getMyRequest(requestId: string | number) {
    return axiosClient.get<ApiResponse<ConsultationRequestItem>, ApiResponse<ConsultationRequestItem>>(
      `/api/consultation-requests/${requestId}`
    )
  },
  cancelRequest(requestId: string | number) {
    return axiosClient.patch<ApiResponse<ConsultationRequestItem>, ApiResponse<ConsultationRequestItem>>(
      `/api/consultation-requests/${requestId}/cancel`
    )
  },
  cancelQueueRequest(requestId: string | number) {
    return axiosClient.patch<ApiResponse<ConsultationRequestResponse>, ApiResponse<ConsultationRequestResponse>>(
      `/api/consultation-requests/${requestId}/cancel`
    )
  },
  confirmQueueRequest(requestId: string | number, payload: ConfirmConsultationRequestPayload) {
    return axiosClient.post<ApiResponse<ConsultationSessionResponse>, ApiResponse<ConsultationSessionResponse>>(
      `/api/consultation-requests/${requestId}/confirm`,
      payload
    )
  },

  approveRequest(requestId: string | number, payload: ApproveConsultationRequestPayload) {
    return axiosClient.patch<ApiResponse<ConsultationRequestItem>, ApiResponse<ConsultationRequestItem>>(
      `/api/admin/consultation-requests/${requestId}/approve`,
      payload
    )
  },
  rejectRequest(requestId: string | number, payload: RejectConsultationRequestPayload) {
    return axiosClient.patch<ApiResponse<ConsultationRequestItem>, ApiResponse<ConsultationRequestItem>>(
      `/api/admin/consultation-requests/${requestId}/reject`,
      payload
    )
  },
  listMySessions(params: PageParams = {}) {
    return axiosClient.get<ApiResponse<ConsultationSessionPage>, ApiResponse<ConsultationSessionPage>>(
      "/api/consultation-sessions",
      { params }
    )
  },
  getSession(sessionId: string | number) {
    return axiosClient.get<ApiResponse<ConsultationSessionItem>, ApiResponse<ConsultationSessionItem>>(
      `/api/consultation-sessions/${sessionId}`
    )
  },
  createSessionByAdmin(payload: AdminCreateConsultationSessionPayload) {
    return axiosClient.post<ApiResponse<ConsultationSessionItem>, ApiResponse<ConsultationSessionItem>>(
      "/api/admin/consultation-sessions",
      payload
    )
  },
  listAdminSessions(params: AdminListSessionsParams = {}) {
    return axiosClient.get<ApiResponse<ConsultationSessionPage>, ApiResponse<ConsultationSessionPage>>(
      "/api/admin/consultation-sessions",
      { params }
    )
  },
  requestRenewal(sessionId: string | number, payload?: RequestConsultationRenewalPayload) {
    return axiosClient.post<ApiResponse<ConsultationRenewalResponse>, ApiResponse<ConsultationRenewalResponse>>(
      `/api/consultation-sessions/${sessionId}/renewals`,
      payload
    )
  },
  listSessionRenewals(sessionId: string | number) {
    return axiosClient.get<ApiResponse<ConsultationRenewalResponse[]>, ApiResponse<ConsultationRenewalResponse[]>>(
      `/api/consultation-sessions/${sessionId}/renewals`
    )
  },
  cancelRenewal(renewalId: string | number) {
    return axiosClient.patch<ApiResponse<ConsultationRenewalResponse>, ApiResponse<ConsultationRenewalResponse>>(
      `/api/consultation-renewals/${renewalId}/cancel`
    )
  },
  getSessionExtensions(sessionId: string | number) {
    return axiosClient.get<ApiResponse<SessionExtensionResponse[]>, ApiResponse<SessionExtensionResponse[]>>(
      `/api/consultation-sessions/${sessionId}/extensions`
    )
  },
  beginRenewalReview(renewalId: string | number) {
    return axiosClient.patch<ApiResponse<ConsultationRenewalResponse>, ApiResponse<ConsultationRenewalResponse>>(
      `/api/admin/consultation-renewals/${renewalId}/begin-review`
    )
  },
  decideRenewal(renewalId: string | number, payload: DecideConsultationRenewalPayload) {
    return axiosClient.patch<ApiResponse<ConsultationRenewalResponse>, ApiResponse<ConsultationRenewalResponse>>(
      `/api/admin/consultation-renewals/${renewalId}/decision`,
      payload
    )
  },
  getRenewalAgreement(renewalId: string | number) {
    return axiosClient.get<ApiResponse<CareServiceAgreementResponse>, ApiResponse<CareServiceAgreementResponse>>(
      `/api/consultation-renewals/${renewalId}/agreement`
    )
  },
  acceptRenewalAgreement(renewalId: string | number, payload: AcceptCareServiceAgreementRequest) {
    return axiosClient.post<ApiResponse<CareServiceAgreementResponse>, ApiResponse<CareServiceAgreementResponse>>(
      `/api/consultation-renewals/${renewalId}/agreement/accept`,
      payload
    )
  },
  createRenewalPayment(renewalId: string | number) {
    return axiosClient.post<ApiResponse<ConsultationPaymentResponse>, ApiResponse<ConsultationPaymentResponse>>(
      `/api/consultation-renewals/${renewalId}/payment`
    )
  },
  getRenewalPaymentAttempts(renewalId: string | number) {
    return axiosClient.get<ApiResponse<ConsultationPaymentAttemptItem[]>, ApiResponse<ConsultationPaymentAttemptItem[]>>(
      `/api/consultation-renewals/${renewalId}/payment/attempts`
    )
  },
  closeSession(sessionId: string | number, payload: CloseConsultationPayload) {
    return axiosClient.patch<ApiResponse<ConsultationSessionItem>, ApiResponse<ConsultationSessionItem>>(
      `/api/admin/consultation-sessions/${sessionId}/close`,
      payload
    )
  },
  expireOverdueSessions() {
    return axiosClient.post<ApiResponse<void>, ApiResponse<void>>(
      "/api/admin/consultation-sessions/expire-overdue"
    )
  },
  activateScheduledSessions() {
    return axiosClient.post<ApiResponse<void>, ApiResponse<void>>(
      "/api/admin/consultation-sessions/activate-scheduled"
    )
  },
  expireWaitingPaymentRequests() {
    return axiosClient.post<ApiResponse<void>, ApiResponse<void>>(
      "/api/admin/consultation-requests/expire-waiting-payment"
    )
  },
  listMessages(sessionId: string | number, params: PageParams = {}) {
    return axiosClient.get<ApiResponse<ConsultationMessagePage>, ApiResponse<ConsultationMessagePage>>(
      `/api/consultation-sessions/${sessionId}/messages`,
      { params }
    )
  },
  listMessagesBefore(sessionId: string | number, beforeMessageId: string, params: PageParams = {}) {
    return axiosClient.get<ApiResponse<ConsultationMessagePage>, ApiResponse<ConsultationMessagePage>>(
      `/api/consultation-sessions/${sessionId}/messages/before/${beforeMessageId}`,
      { params }
    )
  },
  sendMessage(sessionId: string | number, payload: SendConsultationMessagePayload) {
    return axiosClient.post<ApiResponse<ConsultationMessageItem>, ApiResponse<ConsultationMessageItem>>(
      `/api/consultation-sessions/${sessionId}/messages`,
      payload
    )
  },
  markRead(sessionId: string | number, lastReadMessageId: string) {
    return axiosClient.patch<ApiResponse<ConsultationParticipantItem>, ApiResponse<ConsultationParticipantItem>>(
      `/api/consultation-sessions/${sessionId}/messages/read`,
      { lastReadMessageId }
    )
  },
  listCareServicePackages(params: PageParams = {}) {
    return axiosClient.get<ApiResponse<PageResponse<CareServicePackage>>, ApiResponse<PageResponse<CareServicePackage>>>(
      "/api/care-service-packages",
      { params }
    )
  },
  getCareServicePackage(packageId: string | number) {
    return axiosClient.get<ApiResponse<CareServicePackage>, ApiResponse<CareServicePackage>>(
      `/api/care-service-packages/${packageId}`
    )
  },
  submitMoreInfo(requestId: string | number, payload: SubmitConsultationMoreInfoPayload) {
    return axiosClient.patch<ApiResponse<ConsultationRequestItem>, ApiResponse<ConsultationRequestItem>>(
      `/api/consultation-requests/${requestId}/more-info`,
      payload
    )
  },
  getAgreement(requestId: string | number) {
    return axiosClient.get<ApiResponse<CareServiceAgreementResponse>, ApiResponse<CareServiceAgreementResponse>>(
      `/api/consultation-requests/${requestId}/agreement`
    )
  },
  acceptAgreement(requestId: string | number, payload: AcceptCareServiceAgreementRequest) {
    return axiosClient.post<ApiResponse<CareServiceAgreementResponse>, ApiResponse<CareServiceAgreementResponse>>(
      `/api/consultation-requests/${requestId}/agreement/accept`,
      payload
    )
  },
  getRequestDetail(requestId: string | number) {
    return axiosClient.get<ApiResponse<ConsultationRequestReviewResponse>, ApiResponse<ConsultationRequestReviewResponse>>(
      `/api/admin/consultation-requests/${requestId}`
    )
  },
  requestMoreInfo(requestId: string | number, payload: { reason: string }) {
    return axiosClient.patch<ApiResponse<ConsultationRequestReviewResponse>, ApiResponse<ConsultationRequestReviewResponse>>(
      `/api/admin/consultation-requests/${requestId}/need-more-info`,
      payload
    )
  },
  listDoctorCandidates(requestId: string | number, params: { specialty?: string; keyword?: string; eligibleOnly?: boolean; page?: number; size?: number } = {}) {
    return axiosClient.get<ApiResponse<PageResponse<DoctorCandidateResponse>>, ApiResponse<PageResponse<DoctorCandidateResponse>>>(
      `/api/admin/consultation-requests/${requestId}/doctor-candidates`,
      { params }
    )
  },
  getDoctorCareProfile(doctorId: string) {
    return axiosClient.get<ApiResponse<DoctorCareProfileResponse>, ApiResponse<DoctorCareProfileResponse>>(
      `/api/admin/doctors/${doctorId}/care-profile`
    )
  },
  updateDoctorCareProfile(doctorId: string, payload: DoctorCareProfilePayload) {
    return axiosClient.put<ApiResponse<DoctorCareProfileResponse>, ApiResponse<DoctorCareProfileResponse>>(
      `/api/admin/doctors/${doctorId}/care-profile`,
      payload
    )
  },
  getMyDoctorCareProfile() {
    return axiosClient.get<ApiResponse<DoctorCareProfileResponse>, ApiResponse<DoctorCareProfileResponse>>(
      "/api/doctor/care-profile"
    )
  },
  updateMyDoctorAvailability(payload: UpdateDoctorAvailabilityPayload) {
    return axiosClient.patch<ApiResponse<DoctorCareProfileResponse>, ApiResponse<DoctorCareProfileResponse>>(
      "/api/doctor/care-profile/availability",
      payload
    )
  },
  listAdminCareServicePackages(params: { status?: string; page?: number; size?: number } = {}) {
    return axiosClient.get<ApiResponse<PageResponse<CareServicePackage>>, ApiResponse<PageResponse<CareServicePackage>>>(
      "/api/admin/care-service-packages",
      { params }
    )
  },
  getAdminCareServicePackage(packageId: string | number) {
    return axiosClient.get<ApiResponse<CareServicePackage>, ApiResponse<CareServicePackage>>(
      `/api/admin/care-service-packages/${packageId}`
    )
  },
  createCareServicePackage(payload: CreateCareServicePackagePayload) {
    return axiosClient.post<ApiResponse<CareServicePackage>, ApiResponse<CareServicePackage>>(
      "/api/admin/care-service-packages",
      payload
    )
  },
  updateCareServicePackage(packageId: string | number, payload: UpdateCareServicePackagePayload) {
    return axiosClient.patch<ApiResponse<CareServicePackage>, ApiResponse<CareServicePackage>>(
      `/api/admin/care-service-packages/${packageId}`,
      payload
    )
  },
  activateCareServicePackage(packageId: string | number) {
    return axiosClient.patch<ApiResponse<CareServicePackage>, ApiResponse<CareServicePackage>>(
      `/api/admin/care-service-packages/${packageId}/activate`
    )
  },
  deactivateCareServicePackage(packageId: string | number) {
    return axiosClient.patch<ApiResponse<CareServicePackage>, ApiResponse<CareServicePackage>>(
      `/api/admin/care-service-packages/${packageId}/deactivate`
    )
  },
  retireCareServicePackage(packageId: string | number) {
    return axiosClient.patch<ApiResponse<CareServicePackage>, ApiResponse<CareServicePackage>>(
      `/api/admin/care-service-packages/${packageId}/retire`
    )
  },
  createConsultationPayment(requestId: string | number) {
    return axiosClient.post<ApiResponse<ConsultationPaymentResponse>, ApiResponse<ConsultationPaymentResponse>>(
      `/api/consultation-requests/${requestId}/payment`
    )
  },
  getConsultationPayment(requestId: string | number) {
    return axiosClient.get<ApiResponse<ConsultationPaymentResponse>, ApiResponse<ConsultationPaymentResponse>>(
      `/api/consultation-requests/${requestId}/payment`
    )
  },
  getPaymentAttempts(requestId: string | number) {
    return axiosClient.get<ApiResponse<ConsultationPaymentAttemptItem[]>, ApiResponse<ConsultationPaymentAttemptItem[]>>(
      `/api/consultation-requests/${requestId}/payment/attempts`
    )
  },
  getDoctorDispatchStatus() {
    return axiosClient.get<ApiResponse<DoctorDispatchStatusResponse>, ApiResponse<DoctorDispatchStatusResponse>>(
      "/api/doctor/dispatch-status"
    )
  },
  updateDoctorDispatchStatus(dispatchStatus: DoctorDispatchStatus) {
    return axiosClient.patch<ApiResponse<DoctorDispatchStatusResponse>, ApiResponse<DoctorDispatchStatusResponse>>(
      "/api/doctor/dispatch-status",
      { dispatchStatus }
    )
  },
  updateDoctorDispatchPreferences(stopAfterCurrentSession: boolean) {
    return axiosClient.patch<ApiResponse<DoctorDispatchStatusResponse>, ApiResponse<DoctorDispatchStatusResponse>>(
      "/api/doctor/dispatch-preferences",
      { stopAfterCurrentSession }
    )
  },
  getDoctorCurrentOffer() {
    return axiosClient.get<ApiResponse<DoctorConsultationOfferResponse>, ApiResponse<DoctorConsultationOfferResponse>>(
      "/api/doctor/consultation-offers/current"
    )
  },
  acceptDoctorOffer(offerId: string) {
    return axiosClient.post<ApiResponse<DoctorConsultationOfferResponse>, ApiResponse<DoctorConsultationOfferResponse>>(
      `/api/doctor/consultation-offers/${offerId}/accept`
    )
  },
  rejectDoctorOffer(offerId: string) {
    return axiosClient.post<ApiResponse<DoctorConsultationOfferResponse>, ApiResponse<DoctorConsultationOfferResponse>>(
      `/api/doctor/consultation-offers/${offerId}/reject`
    )
  },
  getDoctorSessions(params: PageParams = {}) {
    return axiosClient.get<ApiResponse<PageResponse<DoctorConsultationSessionResponse>>, ApiResponse<PageResponse<DoctorConsultationSessionResponse>>>(
      "/api/doctor/consultation-sessions",
      { params }
    )
  },
  getDoctorSessionDetail(sessionId: string | number) {
    return axiosClient.get<ApiResponse<DoctorConsultationDetailResponse>, ApiResponse<DoctorConsultationDetailResponse>>(
      `/api/doctor/consultation-sessions/${sessionId}`
    )
  },
  shareHealthRecord(sessionId: string | number, recordId: string | number) {
    return axiosClient.post<ApiResponse<EpisodeHealthRecordAuthorizationResponse>, ApiResponse<EpisodeHealthRecordAuthorizationResponse>>(
      `/api/consultation-sessions/${sessionId}/health-records/${recordId}/share`
    )
  },
  getDoctorScopedRecords(sessionId: string | number, params: PageParams = {}) {
    return axiosClient.get<ApiResponse<PageResponse<DoctorScopedHealthRecordResponse>>, ApiResponse<PageResponse<DoctorScopedHealthRecordResponse>>>(
      `/api/doctor/consultation-sessions/${sessionId}/health-records`,
      { params }
    )
  },
  getDoctorScopedRecordDetail(sessionId: string | number, recordId: string | number) {
    return axiosClient.get<ApiResponse<DoctorScopedHealthRecordResponse>, ApiResponse<DoctorScopedHealthRecordResponse>>(
      `/api/doctor/consultation-sessions/${sessionId}/health-records/${recordId}`
    )
  },
  getDoctorScopedRawArtifact(sessionId: string | number, recordId: string | number) {
    return axiosClient.get<ApiResponse<DoctorRawArtifactResponse>, ApiResponse<DoctorRawArtifactResponse>>(
      `/api/doctor/consultation-sessions/${sessionId}/health-records/${recordId}/raw-artifact`
    )
  },
  reviewDoctorScopedRecordAttention(sessionId: string | number, recordId: string | number) {
    return axiosClient.patch<ApiResponse<DoctorScopedHealthRecordResponse>, ApiResponse<DoctorScopedHealthRecordResponse>>(
      `/api/doctor/consultation-sessions/${sessionId}/health-records/${recordId}/attention/review`
    )
  },
  verifyDoctorScopedRecordClinically(
    sessionId: string | number,
    recordId: string | number,
    payload: { verifiedLabel: "NORMAL" | "AFIB" | "AFIB_SUSPECTED" | "UNCERTAIN"; note?: string }
  ) {
    return axiosClient.patch<ApiResponse<DoctorScopedHealthRecordResponse>, ApiResponse<DoctorScopedHealthRecordResponse>>(
      `/api/doctor/consultation-sessions/${sessionId}/health-records/${recordId}/clinical-verification`,
      payload
    )
  },
  requestSessionTermination(sessionId: string | number, payload: RequestSessionTerminationRequest) {
    return axiosClient.post<ApiResponse<ConsultationSessionItem>, ApiResponse<ConsultationSessionItem>>(
      `/api/consultation-sessions/${sessionId}/termination-request`,
      payload
    )
  },
  getDoctorContinuitySummaries(sessionId: string | number) {
    return axiosClient.get<ApiResponse<CareContinuitySummaryResponse[]>, ApiResponse<CareContinuitySummaryResponse[]>>(
      `/api/doctor/consultation-sessions/${sessionId}/continuity-summaries`
    )
  },
  getDoctorFinalSummary(sessionId: string | number) {
    return axiosClient.get<ApiResponse<ConsultationFinalSummaryResponse>, ApiResponse<ConsultationFinalSummaryResponse>>(
      `/api/doctor/consultation-sessions/${sessionId}/final-summary`
    )
  },
  updateDoctorFinalSummary(sessionId: string | number, payload: UpsertConsultationFinalSummaryPayload) {
    return axiosClient.put<ApiResponse<ConsultationFinalSummaryResponse>, ApiResponse<ConsultationFinalSummaryResponse>>(
      `/api/doctor/consultation-sessions/${sessionId}/final-summary`,
      payload
    )
  },
  finalizeDoctorFinalSummary(sessionId: string | number) {
    return axiosClient.patch<ApiResponse<ConsultationFinalSummaryResponse>, ApiResponse<ConsultationFinalSummaryResponse>>(
      `/api/doctor/consultation-sessions/${sessionId}/final-summary/finalize`
    )
  },
  addDoctorFinalSummaryAddendum(sessionId: string | number, payload: CreateFinalSummaryAddendumPayload) {
    return axiosClient.post<ApiResponse<FinalSummaryAddendumResponse>, ApiResponse<FinalSummaryAddendumResponse>>(
      `/api/doctor/consultation-sessions/${sessionId}/final-summary/addenda`,
      payload
    )
  },
  getMemberFinalSummary(sessionId: string | number) {
    return axiosClient.get<ApiResponse<ConsultationFinalSummaryResponse>, ApiResponse<ConsultationFinalSummaryResponse>>(
      `/api/consultation-sessions/${sessionId}/final-summary`
    )
  },
  getAdminFinalSummary(sessionId: string | number) {
    return axiosClient.get<ApiResponse<ConsultationFinalSummaryResponse>, ApiResponse<ConsultationFinalSummaryResponse>>(
      `/api/admin/consultation-sessions/${sessionId}/final-summary`
    )
  },
  getCurrentContinuation(sessionId: string | number) {
    return axiosClient.get<ApiResponse<ContinuationDecisionResponse>, ApiResponse<ContinuationDecisionResponse>>(
      `/api/consultation-sessions/${sessionId}/continuations/current`
    )
  },
  submitContinuationDecision(sessionId: string | number, round: number, payload: SubmitContinuationDecisionPayload) {
    return axiosClient.put<ApiResponse<ContinuationDecisionResponse>, ApiResponse<ContinuationDecisionResponse>>(
      `/api/consultation-sessions/${sessionId}/continuations/${round}/decision`,
      payload
    )
  },
  getCareHistory(params?: { page?: number; size?: number }) {
    return axiosClient.get<ApiResponse<PageResponse<CareHistoryEpisodeResponse>>, ApiResponse<PageResponse<CareHistoryEpisodeResponse>>>(
      "/api/care-history",
      { params }
    )
  },
  getCareHistoryEpisode(sessionId: string | number) {
    return axiosClient.get<ApiResponse<CareHistoryEpisodeResponse>, ApiResponse<CareHistoryEpisodeResponse>>(
      `/api/care-history/${sessionId}`
    )
  },
}
