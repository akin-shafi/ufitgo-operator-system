

import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { DashboardLayout } from "../../components/layout/DashboardLayout"
import { PackageForm } from "../../components/features/packages/PackageForm"
import { usePackages } from "../../hooks/usePackages"
import { packagesService } from "../../api/services/packages.service"

const CreatePackageScreen = () => {
  const navigate = useNavigate()
  const { createPackage } = usePackages()
  const [error, setError] = useState(null)

  const handleSubmit = async (data, submitForReview) => {
    try {
      setError(null)
      const created = await createPackage(data)
      if (submitForReview) {
        try {
          await packagesService.submitForReview(created.id)
        } catch (err) {
          navigate(`/packages/${created.id}/edit`, { state: { error: `Draft saved, but review submission failed: ${err.message}` } })
          return
        }
      }
      navigate("/packages")
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <DashboardLayout title="Create New Package">
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-600">{error}</p>
        </div>
      )}

      <PackageForm onSubmit={handleSubmit} onCancel={() => navigate("/packages")} />
    </DashboardLayout>
  )
}

export default CreatePackageScreen 
