"use client"

import { useState, useEffect } from "react"
import { packagesService } from "../api/services/packages.service.js"

export const usePackages = () => {
  console.log("[v0] usePackages hook initializing...")

  // Packages state
  const [packages, setPackages] = useState([])
  const [packagesLoading, setPackagesLoading] = useState(true)
  const [packagesError, setPackagesError] = useState(null)

  // Metadata state
  const [packageTypes, setPackageTypes] = useState([])
  const [serviceLevels, setServiceLevels] = useState([])
  const [availableExtensions, setAvailableExtensions] = useState([])
  const [metadataLoading, setMetadataLoading] = useState(true)
  const [metadataError, setMetadataError] = useState(null)

  // Fetch packages
  const fetchPackages = async () => {
    try {
      setPackagesLoading(true)
      setPackagesError(null)
      const data = await packagesService.getAll()
      setPackages(data || [])
    } catch (err) {
      console.error("[v0] Error fetching packages:", err)
      setPackagesError(err.message || "Failed to load packages")
    } finally {
      setPackagesLoading(false)
    }
  }

  // Fetch metadata
  const fetchMetadata = async () => {
    try {
      setMetadataLoading(true)
      setMetadataError(null)

      const [typesRes, levelsRes, extensionsRes] = await Promise.all([
        packagesService.getPackageTypes(),
        packagesService.getServiceLevels(),
        packagesService.getExtensions(),
      ])

      setPackageTypes(typesRes || [])
      setServiceLevels(levelsRes || [])
      setAvailableExtensions(extensionsRes?.data || [])
    } catch (err) {
      console.error("[v0] Error fetching metadata:", err)
      setMetadataError(err.message || "Failed to load package options")
    } finally {
      setMetadataLoading(false)
    }
  }

  // AI Suggestion — now centralized
  const suggestPackageContent = async ({ name, packageType = "tour", serviceLevel = "standard" }) => {
    const res = await packagesService.suggest({ name, packageType, serviceLevel })
    return {
      description: res?.data.description?.trim() || "",
      itinerary: res?.data.itinerary?.trim() || "",
    }
  }

  // CRUD
  const createPackage = async (packageData) => {
    const newPackage = await packagesService.create(packageData)
    setPackages((prev) => [...prev, newPackage])
    return newPackage
  }

  const updatePackage = async (id, packageData) => {
    const updated = await packagesService.update(id, packageData)
    setPackages((prev) => prev.map((pkg) => (pkg.id === id ? updated : pkg)))
    return updated
  }

  const createVariant = async (id, variantLabel) => {
    const response = await packagesService.createVariant(id, variantLabel)
    return response?.data
  }

  const deletePackage = async (id) => {
    await packagesService.delete(id)
    setPackages((prev) => prev.filter((pkg) => pkg.id !== id))
  }

  useEffect(() => {
    fetchPackages()
    fetchMetadata()
  }, [])

  const loading = packagesLoading || metadataLoading

  return {
    packages,
    packagesLoading,
    packagesError,
    packageTypes,
    serviceLevels,
    availableExtensions,
    suggestPackageContent,
    metadataLoading,
    metadataError,

    loading,

    fetchPackages,
    fetchMetadata,
    createPackage,
    updatePackage,
    deletePackage,
    createVariant,
    suggestPackageContent, // ← Now properly exposed
  }
}