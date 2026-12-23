import { apiClient } from "../client.js"
import { ENDPOINTS } from "../endpoints"

export const packagesService = {
  // ========================
  // PACKAGES CRUD
  // ========================
  getAll: async () => {
    const res = await apiClient.get(ENDPOINTS.PACKAGES.LIST)
    return res.data
  },

  getById: async (id) => {
    const res = await apiClient.get(ENDPOINTS.PACKAGES.GET(id))
    return res.data
  },

  create: async (data) => {
    const res = await apiClient.post(ENDPOINTS.PACKAGES.CREATE, data)
    return res.data
  },

  update: async (id, data) => {
    const res = await apiClient.put(ENDPOINTS.PACKAGES.UPDATE(id), data)
    return res.data
  },
  submitForReview: async (id) => {
    const res = await apiClient.post(`/operator/packages/${id}/submit-review`)
    return res.data
  },

  // Copies a package as a new draft option of the same trip (same departure, different option).
  createVariant: async (id, variantLabel) => {
    const res = await apiClient.post(`/operator/packages/${id}/variant`, { variantLabel })
    return res.data
  },

  delete: async (id) => {
    const res = await apiClient.delete(ENDPOINTS.PACKAGES.DELETE(id))
    return res.data
  },

  // ========================
  // METADATA (ENUMS)
  // ========================
  getPackageTypes: async () => {
    const res = await apiClient.get(ENDPOINTS.PACKAGES.TYPES)
    return res.data
  },

  getServiceLevels: async () => {
    const res = await apiClient.get(ENDPOINTS.PACKAGES.SERVICE_LEVELS)
    return res.data
  },

  getExtensions: async () => {
    const res = await apiClient.get(ENDPOINTS.EXTENSIONS.LIST)
    return res.data
  },

  suggest: async (data) => {
    const res = await apiClient.post(ENDPOINTS.PACKAGES.SUGGEST, data);
    return res.data;
  },
  getTemplates: async () => {
    const res = await apiClient.get("/operator/settings/public/PACKAGE_TEMPLATES_V1")
    return res.value
  },
  getPublishedPolicies: async () => {
    const res = await apiClient.get("/operator/policies/published")
    return res.data
  },
}
