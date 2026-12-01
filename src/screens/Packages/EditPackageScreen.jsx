

import { useState, useEffect } from "react"
import { useLocation, useNavigate, useParams } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { DashboardLayout } from "../../components/layout/DashboardLayout"
import { PackageForm } from "../../components/features/packages/PackageForm"
import { Spinner } from "../../components/common/Spinner"
import { packagesService } from "../../api/services/packages.service"
import { usePackages } from "../../hooks/usePackages"
import { mapApiPackageToFormInitialData } from "../../utils/packageMapper"

const EditPackageScreen = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { updatePackage } = usePackages()
  const [packageData, setPackageData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(location.state?.error || null)

  useEffect(() => {
    fetchPackage()
  }, [id])

  const fetchPackage = async () => {
    try {
      setLoading(true)
      const data = await packagesService.getById(id)
      setPackageData(mapApiPackageToFormInitialData(data))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (data, submitForReview) => {
    try {
      setError(null)
      await updatePackage(id, data)
      if (submitForReview) await packagesService.submitForReview(id)
      navigate("/packages")
    } catch (err) {
      setError(err.message)
    }
  }

  if (loading) {
    return (
      <DashboardLayout title="Edit Package">
        <div className="flex items-center justify-center h-64">
          <Spinner />
        </div>
      </DashboardLayout>
    )
  }

  if (error && !packageData) {
    return (
      <DashboardLayout title="Edit Package">
        <div className="card text-center py-12">
          <p className="text-red-600 mb-4">{error}</p>
          <button onClick={() => navigate("/packages")} className="btn-secondary">
            Back to Packages
          </button>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout title="Edit Package">
      <div className="flex items-center gap-4 mb-6">
        <button
          onClick={() => navigate("/packages")}
          className="w-10 h-10 rounded-xl border border-border flex items-center justify-center text-fg hover:bg-border/50 transition"
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-fg">Edit Package</h1>
          <p className="text-fg/60">Update your package details</p>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-600">{error}</p>
        </div>
      )}

      {packageData.reviewStatus === "pending" ? (
        <div className="card p-5">This package is awaiting admin review and cannot be edited until a decision is made.</div>
      ) : (
        <>
          {packageData.reviewStatus === "rejected" && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">Review changes requested: {packageData.reviewReason}</div>}
          {packageData.reviewStatus === "approved" && packageData.status === "active" ? (
            <div className="card p-5">Deactivate this package before editing and resubmitting it for review.</div>
          ) : <PackageForm initialData={packageData} onSubmit={handleSubmit} onCancel={() => navigate("/packages")} />}
        </>
      )}
    </DashboardLayout>
  )
}
export default EditPackageScreen
