import { lazy } from "react"
import { Navigate, createBrowserRouter, useLocation } from "react-router-dom"

import { GlobalErrorBoundary } from "@/components/custom/GlobalErrorBoundary"
import { LazyElement } from "@/components/custom/LazyElement"
import AppLoader from "@/components/custom/AppLoader"
import { GuestOnlyRoute } from "@/pages/commons/GuestOnlyRoute"
import { ProtectedRoute } from "@/pages/commons/ProtectedRoute"

import { USER_ROLES, getDefaultGeneralRouteForRole, getDefaultRouteForRole } from "@/constants"
import { useAuthStore } from "@/stores/auth-store"

const AppLayout = lazy(() => import("@/pages/app/app-layout"))
const DashboardPage = lazy(() => import("@/pages/app/general/dashboard"))
const RemindersPage = lazy(() => import("@/pages/app/general/reminders"))
const AfibHistoryPage = lazy(() => import("@/pages/app/general/afib-history"))
const ReportsPage = lazy(() => import("@/pages/app/general/reports"))
const CareHistoryPage = lazy(() => import("@/pages/app/general/care-history"))
const ProfilePage = lazy(() => import("@/pages/app/general/profile"))
const ConsultationsPage = lazy(() => import("@/pages/app/general/consultations"))
const MemberSessionWorkspacePage = lazy(() => import("@/pages/app/general/consultations/workspace"))
const PaymentResultPage = lazy(() => import("@/pages/app/general/payment-result"))
const CreditPaymentResultPage = lazy(() => import("@/pages/app/general/credits/payment-result"))
const NutritionHomePage = lazy(() => import("@/pages/app/general/nutrition"))
const SportsShowcasePage = lazy(() => import("@/pages/app/general/sports"))
const MemberStatisticsPage = lazy(() => import("@/pages/app/general/statistics"))

const UserManagementPage = lazy(() => import("@/pages/app/management/users"))
const MemberDetailPage = lazy(() => import("@/pages/app/management/users/detail"))
const AdminCreditOperationsPage = lazy(() => import("@/pages/app/management/credit-operations"))
const AdminHealthRecordsPage = lazy(() => import("@/pages/app/management/health-records"))
const AdminNutritionRulesPage = lazy(() => import("@/pages/app/management/nutrition-rules"))
const AdminStatisticsPage = lazy(() => import("@/pages/app/management/statistics"))
const DoctorSessionsPage = lazy(() => import("@/pages/app/management/doctor-consultations"))
const DoctorSessionWorkspacePage = lazy(() => import("@/pages/app/management/doctor-consultations/workspace"))
const DoctorStatisticsPage = lazy(() => import("@/pages/app/doctor/statistics"))

const LandingPage = lazy(() => import("@/pages/public/landing"))
const LoginPage = lazy(() => import("@/pages/public/login"))
const ForgotPasswordPage = lazy(() => import("@/pages/public/forgot-password"))
const TermsPage = lazy(() => import("@/pages/public/terms"))
const NotFoundPage = lazy(() => import("@/pages/public/not-found"))

/** Redirect giữ nguyên query string (quan trọng với URL PayOS trả về). */
function RedirectPreserveQuery({ to }: { to: string }) {
  const location = useLocation()
  return <Navigate to={{ pathname: to, search: location.search }} replace />
}

function AppRoleHomeRedirect() {
  const userSession = useAuthStore((state) => state.userSession)
  return <Navigate to={getDefaultRouteForRole(userSession?.role)} replace />
}

/** /app/general: vào trang mặc định của phân hệ Cá nhân (staff cũng có trang ở đây, không đá về Quản trị). */
function AppGeneralHomeRedirect() {
  const userSession = useAuthStore((state) => state.userSession)
  return <Navigate to={getDefaultGeneralRouteForRole(userSession?.role)} replace />
}

/** Quản trị tư vấn thuộc Management; giữ link cũ và query cho bookmark. */
function GeneralConsultationsRoute() {
  const role = useAuthStore((state) => state.userSession?.role)
  if (role === USER_ROLES.SUPER_ADMIN || role === USER_ROLES.ADMIN) {
    return <RedirectPreserveQuery to="/app/management/consultations" />
  }
  return <ConsultationsPage />
}

const wrap = (node: React.ReactNode) => <LazyElement>{node}</LazyElement>

/**
 * CẤU TRÚC ROUTE
 * ==============
 * /                    Landing (public)
 * /terms               Điều khoản (public)
 * /login, /register... GuestOnly (đã đăng nhập thì đá về app)
 * /app                 Yêu cầu đăng nhập (ProtectedRoute + MemberLayout)
 *   /app/general/*     Phân hệ NGƯỜI DÙNG — mọi role đăng nhập đều vào được
 *   /app/management/*  Phân hệ QUẢN TRỊ — gác quyền 1 lần ở cổng này
 *                      (SUPER_ADMIN / ADMIN / DOCTOR),
 *                      từng trang con siết thêm nếu cần
 * Cuối file: các redirect từ đường dẫn cũ (bookmark, link PayOS...) về đường mới.
 */
export const router = createBrowserRouter([
  // ---------- PUBLIC ----------
  {
    path: "/",
    errorElement: <GlobalErrorBoundary />,
    element: wrap(<LandingPage />),
  },
  // Chỉ khi chạy dev server: xem thử màn tải toàn màn hình
  ...(import.meta.env.DEV ? [{ path: "/dev/loader", element: <AppLoader /> }] : []),
  {
    path: "/terms",
    errorElement: <GlobalErrorBoundary />,
    element: wrap(<TermsPage />),
  },
  {
    path: "/terms-and-conditions",
    errorElement: <GlobalErrorBoundary />,
    element: wrap(<TermsPage />),
  },

  // ---------- GUEST ONLY ----------
  {
    errorElement: <GlobalErrorBoundary />,
    element: <GuestOnlyRoute />,
    children: [
      { path: "/login", element: wrap(<LoginPage />) },
      { path: "/register", element: wrap(<LoginPage />) },
      { path: "/forgot-password", element: wrap(<ForgotPasswordPage />) },
      { path: "/forgot-password/verify", element: wrap(<ForgotPasswordPage />) },
      { path: "/reset-password", element: wrap(<ForgotPasswordPage />) },
    ],
  },

  // ---------- APP (yêu cầu đăng nhập) ----------
  {
    path: "/app",
    errorElement: <GlobalErrorBoundary />,
    element: (
      <ProtectedRoute>
        <LazyElement>
          <AppLayout />
        </LazyElement>
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <AppRoleHomeRedirect /> },

      // ----- PHÂN HỆ NGƯỜI DÙNG -----
      {
        path: "general",
        children: [
          {
            path: "reminders",
            element: <ProtectedRoute allowedRoles={[USER_ROLES.MEMBER]}>{wrap(<RemindersPage />)}</ProtectedRoute>,
          },
          { index: true, element: <AppGeneralHomeRedirect /> },
          {
            path: "dashboard",
            element: (
              <ProtectedRoute allowedRoles={[USER_ROLES.MEMBER]}>
                {wrap(<DashboardPage />)}
              </ProtectedRoute>
            ),
          },
          {
            path: "statistics",
            element: (
              <ProtectedRoute allowedRoles={[USER_ROLES.MEMBER]} />
            ),
            children: [
              {
                index: true,
                element: <Navigate to="/app/general/statistics/consultations" replace />,
              },
              {
                path: "consultations",
                element: wrap(<MemberStatisticsPage />),
              },
              {
                path: "payments",
                element: wrap(<MemberStatisticsPage />),
              },
              {
                path: "health",
                element: wrap(<MemberStatisticsPage />),
              },
            ],
          },
          {
            path: "afib-history",
            element: (
              <ProtectedRoute allowedRoles={[USER_ROLES.MEMBER]}>
                {wrap(<AfibHistoryPage />)}
              </ProtectedRoute>
            ),
          },
          {
            path: "reports",
            element: (
              <ProtectedRoute allowedRoles={[USER_ROLES.MEMBER]}>
                {wrap(<ReportsPage />)}
              </ProtectedRoute>
            ),
          },
          {
            path: "care-history",
            element: (
              <ProtectedRoute allowedRoles={[USER_ROLES.MEMBER]}>
                {wrap(<CareHistoryPage />)}
              </ProtectedRoute>
            ),
          },
          {
            // Một route duy nhất: nhóm đang xem và chi tiết món (popup) nằm trên query của trang này
            path: "nutrition",
            element: wrap(<NutritionHomePage />),
          },
          {
            // Đường dẫn con cũ (category/food/database) không còn trang riêng
            path: "nutrition/*",
            element: <Navigate to="/app/general/nutrition" replace />,
          },
          {
            path: "sports",
            element: wrap(<SportsShowcasePage />),
          },
          {
            path: "workout",
            element: <Navigate to="/app/general/sports" replace />,
          },
          {
            path: "packages/*",
            element: <Navigate to="/app/general/consultations?tab=credits" replace />,
          },
          {
            path: "token-payments",
            element: <Navigate to="/app/general/consultations?tab=credits&creditTab=orders" replace />,
          },
          { path: "profile", element: wrap(<ProfilePage />) },
          {
            path: "consultations",
            children: [
              { index: true, element: wrap(<GeneralConsultationsRoute />) },
              { path: ":sessionId", element: wrap(<MemberSessionWorkspacePage />) },
              { path: "payment/result", element: wrap(<PaymentResultPage />) },
              { path: "payment/cancel", element: wrap(<PaymentResultPage />) },
            ],
          },
          {
            path: "credits",
            children: [
              {
                index: true,
                element: <Navigate to="/app/general/consultations?tab=credits" replace />,
              },
              {
                path: "payment/result",
                element: (
                  <ProtectedRoute allowedRoles={[USER_ROLES.MEMBER]}>
                    {wrap(<CreditPaymentResultPage />)}
                  </ProtectedRoute>
                ),
              },
              {
                path: "payment/cancel",
                element: (
                  <ProtectedRoute allowedRoles={[USER_ROLES.MEMBER]}>
                    {wrap(<CreditPaymentResultPage />)}
                  </ProtectedRoute>
                ),
              },
            ],
          },
        ],
      },

      // ----- PHÂN HỆ QUẢN TRỊ (gác quyền tại cổng) -----
      {
        path: "management",
        element: (
          <ProtectedRoute
            allowedRoles={[
              USER_ROLES.SUPER_ADMIN,
              USER_ROLES.ADMIN,
              USER_ROLES.DOCTOR,
            ]}
          />
        ),
        children: [
          {
            index: true,
            element: (
              <ProtectedRoute
                allowedRoles={[USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN]}
              >
                <Navigate to="/app/management/statistics/users" replace />
              </ProtectedRoute>
            ),
          },
          {
            path: "users",
            element: (
              <ProtectedRoute allowedRoles={[USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN]} />
            ),
            children: [
              {
                index: true,
                element: wrap(<UserManagementPage />),
              },
              {
                path: ":id",
                element: wrap(<MemberDetailPage />),
              },
            ],
          },
          {
            path: "packages",
            element: <Navigate to="/app/management/credit-operations?tab=packages" replace />,
          },
          {
            path: "credit-packages",
            element: <Navigate to="/app/management/credit-operations?tab=packages" replace />,
          },
          {
            path: "credit-operations",
            element: (
              <ProtectedRoute allowedRoles={[USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN]}>
                {wrap(<AdminCreditOperationsPage />)}
              </ProtectedRoute>
            ),
          },
          {
            path: "consultations",
            element: (
              <ProtectedRoute allowedRoles={[USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN]}>
                {wrap(<ConsultationsPage />)}
              </ProtectedRoute>
            ),
          },
          {
            path: "token-payments",
            element: <Navigate to="/app/management/credit-operations?tab=payments" replace />,
          },
          {
            path: "credit-payments",
            element: <Navigate to="/app/management/credit-operations?tab=payments" replace />,
          },
          {
            path: "nutrition-rules",
            element: (
              <ProtectedRoute allowedRoles={[USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN]}>
                {wrap(<AdminNutritionRulesPage />)}
              </ProtectedRoute>
            ),
          },
          {
            path: "health-records",
            element: (
              <ProtectedRoute allowedRoles={[USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN]}>
                {wrap(<AdminHealthRecordsPage />)}
              </ProtectedRoute>
            ),
          },
          {
            path: "statistics",
            element: (
              <ProtectedRoute allowedRoles={[USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN]} />
            ),
            children: [
              {
                index: true,
                element: <Navigate to="/app/management/statistics/users" replace />,
              },
              {
                path: "users",
                element: wrap(<AdminStatisticsPage />),
              },
              {
                path: "consultations",
                element: wrap(<AdminStatisticsPage />),
              },
              {
                path: "records",
                element: wrap(<AdminStatisticsPage />),
              },
              {
                path: "payments",
                element: wrap(<AdminStatisticsPage />),
              },
            ],
          },
          {
            path: "needs-actions",
            element: <Navigate to="/app/general/dashboard" replace />,
          },
          {
            path: "audit",
            element: <Navigate to="/app/general/dashboard" replace />,
          },
          {
            path: "doctor/consultations",
            element: (
              <ProtectedRoute allowedRoles={[USER_ROLES.DOCTOR]} />
            ),
            children: [
              {
                index: true,
                element: wrap(<DoctorSessionsPage />),
              },
              {
                path: ":sessionId",
                element: wrap(<DoctorSessionWorkspacePage />),
              },
            ],
          },
          {
            path: "doctor/statistics",
            element: <Navigate to="/app/doctor/statistics" replace />,
          },
          {
            path: "doctor/statistics/*",
            element: <Navigate to="/app/doctor/statistics" replace />,
          },
        ],
      },

      // ----- PHÂN HỆ BÁC SĨ (DOCTOR) -----
      {
        path: "doctor",
        element: (
          <ProtectedRoute allowedRoles={[USER_ROLES.DOCTOR]} />
        ),
        children: [
          { index: true, element: <Navigate to="/app/doctor/statistics" replace /> },
          {
            path: "statistics",
            children: [
              {
                index: true,
                element: <Navigate to="/app/doctor/statistics/consultations" replace />,
              },
              {
                path: "consultations",
                element: wrap(<DoctorStatisticsPage />),
              },
              {
                path: "patients",
                element: wrap(<DoctorStatisticsPage />),
              },
            ],
          },
        ],
      },

      // GIỮ TẠM 2 redirect thanh toán: PayOS quay về theo env PAYMENT_RETURN_URL /
      // PAYMENT_CANCEL_URL cấu hình trên server Core — có thể còn trỏ đường cũ.
      // Sau khi đổi 2 env đó sang /app/general/consultations/payment/... thì xóa nốt.
      {
        path: "consultations/payment/result",
        element: <RedirectPreserveQuery to="/app/general/consultations/payment/result" />,
      },
      {
        path: "consultations/payment/cancel",
        element: <RedirectPreserveQuery to="/app/general/consultations/payment/cancel" />,
      },
    ],
  },

  // ---------- 404 ----------
  { path: "*", element: wrap(<NotFoundPage />), errorElement: <GlobalErrorBoundary /> },
])
