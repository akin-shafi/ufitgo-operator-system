import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"

import { AuthProvider } from "./context/AuthContext.jsx"
import { ThemeProvider } from "./context/ThemeContext.jsx"
import { ProtectedRoute } from "./routes/ProtectedRoute.jsx"
import { PolicyInterceptorRoute } from "./routes/PolicyInterceptorRoute.jsx"
import { SessionTimeoutManager } from "./components/common/SessionTimeoutManager.jsx"

/* Auth Screens */
import LoginScreen from "./screens/Auth/LoginScreen.jsx"
import SignupScreen from "./screens/Auth/SignupScreen"
import ForgotPasswordScreen from "./screens/Auth/ForgotPasswordScreen.jsx"
import ResetPasswordScreen from "./screens/Auth/ResetPasswordScreen.jsx"
import SetupPasswordScreen from "./screens/Auth/SetupPasswordScreen.jsx"
import SignupSuccess from "./screens/Auth/SignupSuccess"


/* App Screens */
import DashboardScreen from "./screens/Dashboard/DashboardScreen.jsx"
import PackagesScreen from "./screens/Packages/PackagesScreen.jsx"
import CreatePackageScreen from "./screens/Packages/CreatePackageScreen.jsx"
import EditPackageScreen from "./screens/Packages/EditPackageScreen.jsx"
import PackageDetailsScreen from "./screens/Packages/PackageDetailsScreen.jsx"
import BookingsScreen from "./screens/Bookings/BookingsScreen.jsx"
import BookingDetailsScreen from "./screens/Bookings/BookingDetailsScreen.jsx"
import SharedDocumentsScreen from "./screens/Bookings/SharedDocumentsScreen.jsx"
import VerificationScreen from "./screens/Verification/VerificationScreen.jsx"
import CommissionsScreen from "./screens/Financial/CommissionsScreen.jsx"
import SettingsScreen from "./screens/Settings/SettingsScreen.jsx"
import Profile from "./screens/Settings/Profile.jsx"
import PolicyAgreementScreen from "./screens/Settings/PolicyAgreementScreen.jsx"
import PTARequestsScreen from "./screens/PTA/PTARequestsScreen.jsx"
import { PromosScreen } from "./components/features/promos/PromosScreen.jsx"
import { CreatePromoScreen } from "./components/features/promos/CreatePromoScreen.jsx"
import PolicyDraftsScreen from "./screens/Settings/PolicyDraftsScreen.jsx"
import PolicyDraftReviewScreen from "./screens/Settings/PolicyDraftReviewScreen.jsx"
import CancellationsScreen from "./screens/Cancellations/CancellationsScreen.jsx"
import CancellationPolicyScreen from "./screens/Cancellations/CancellationPolicyScreen.jsx"
import RecordRefundScreen from "./screens/Cancellations/RecordRefundScreen.jsx"

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <SessionTimeoutManager />
          <Routes>

            {/* ===================== */}
            {/* AUTH ROUTES */}
            {/* ===================== */}
            <Route path="/login" element={<LoginScreen />} />
            <Route path="/signup" element={<SignupScreen />} />
            <Route path="/forgot-password" element={<ForgotPasswordScreen />} />
            <Route path="/reset-password" element={<ResetPasswordScreen />} />
            <Route path="/setup-password" element={<SetupPasswordScreen />} />
            <Route path="/signup-success" element={<SignupSuccess />} />
            {/* Reuses the dashboard's cancellation-policy screen, but outside ProtectedRoute and
                PolicyInterceptorRoute: an onboarding-restricted operator cannot reach either (the
                former sends them straight back to /signup, and the latter would redirect them to
                an unrelated commission-policy page they also cannot reach yet). */}
            <Route path="/signup/cancellation-policy" element={<CancellationPolicyScreen embedded />} />

            {/* ===================== */}
            {/* PROTECTED APP ROUTES */}
            {/* ===================== */}
            <Route element={<ProtectedRoute />}>
              <Route element={<PolicyInterceptorRoute />}>
                <Route path="/dashboard" element={<DashboardScreen />} />
                <Route path="/packages" element={<PackagesScreen />} />
                <Route path="/packages/create" element={<CreatePackageScreen />} />
                <Route path="/packages/:id/edit" element={<EditPackageScreen />} />
                <Route path="/packages/:id" element={<PackageDetailsScreen />} />
                <Route path="/bookings" element={<BookingsScreen />} />
                <Route path="/bookings/:id" element={<BookingDetailsScreen />} />
                <Route path="/shared-documents" element={<SharedDocumentsScreen />} />
                <Route path="/verification" element={<VerificationScreen />} />
                <Route path="/financial/commissions" element={<CommissionsScreen />} />
                <Route path="/settings" element={<SettingsScreen />} />
                <Route path="/settings/profile" element={<Profile />} />
                <Route path="/policy-drafts" element={<PolicyDraftsScreen />} />
                <Route path="/policy-drafts/:id" element={<PolicyDraftReviewScreen />} />
                <Route path="/cancellations" element={<CancellationsScreen />} />
                <Route path="/cancellations/policy" element={<CancellationPolicyScreen />} />
                <Route path="/cancellations/:bookingId/record" element={<RecordRefundScreen />} />
                <Route path="/pta-requests" element={<PTARequestsScreen />} />
                <Route path="/promos" element={<PromosScreen />} />
                <Route path="/promos/create" element={<CreatePromoScreen />} />
              </Route>
              
              {/* Note: PolicyAgreementScreen is inside ProtectedRoute but OUTSIDE PolicyInterceptorRoute */}
              <Route path="/policy-agreement" element={<PolicyAgreementScreen />} />
            </Route>

            {/* ===================== */}
            {/* DEFAULT REDIRECT */}
            {/* ===================== */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />

            {/* ===================== */}
            {/* 404 */}
            {/* ===================== */}
            <Route
              path="*"
              element={
                <div className="min-h-screen flex items-center justify-center bg-bg text-fg">
                  <div className="text-center">
                    <h1 className="text-4xl font-bold mb-2">404</h1>
                    <p className="opacity-70 mb-6">Page not found</p>
                    <a
                      href="/dashboard"
                      className="text-primary font-medium hover:underline"
                    >
                      Go back to dashboard
                    </a>
                  </div>
                </div>
              }
            />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
