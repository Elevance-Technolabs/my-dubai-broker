-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "CompanyCategory" AS ENUM ('REAL_ESTATE', 'CARS', 'YACHTS', 'PRIVATE_AVIATION', 'COLLECTIBLES');

-- CreateEnum
CREATE TYPE "AssetType" AS ENUM ('APARTMENT', 'VILLA', 'TOWNHOUSE', 'PENTHOUSE', 'OFFICE', 'RETAIL', 'WAREHOUSE', 'LAND', 'SEDAN', 'SUV', 'SPORTS_CAR', 'CONVERTIBLE', 'TRUCK', 'VAN', 'MOTORCYCLE', 'MOTOR_YACHT', 'SAILING_YACHT', 'SUPER_YACHT', 'SPEED_BOAT', 'CATAMARAN', 'JET', 'HELICOPTER', 'TURBOPROP', 'WATCH', 'ART', 'JEWELLERY', 'HANDBAG', 'WINE_SPIRITS', 'COINS_STAMPS', 'OTHER_COLLECTIBLE');

-- CreateEnum
CREATE TYPE "OfferingType" AS ENUM ('SALE', 'LONG_TERM_RENT', 'SHORT_TERM_RENT', 'OFF_PLAN', 'CHARTER', 'PRICE_ON_REQUEST');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'PENDING_REVIEW', 'CHANGES_REQUIRED', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PublicationStatus" AS ENUM ('UNPUBLISHED', 'SCHEDULED', 'LIVE', 'PAUSED', 'EXPIRED', 'DELETED', 'SOLD_OUT');

-- CreateEnum
CREATE TYPE "PermitStatus" AS ENUM ('PENDING', 'ACTIVE', 'REJECTED', 'SUPERSEDED');

-- CreateEnum
CREATE TYPE "CompanyStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'PENDING_REVIEW', 'CHANGES_REQUIRED', 'APPROVED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('MISSING', 'UPLOADED', 'UNDER_REVIEW', 'VALID', 'EXPIRING', 'EXPIRED');

-- CreateEnum
CREATE TYPE "Currency" AS ENUM ('AED', 'USD', 'EUR', 'GBP', 'SAR', 'QAR');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('super_admin', 'platform_reviewer', 'company_owner', 'company_manager', 'agent');

-- CreateEnum
CREATE TYPE "UploadStatus" AS ENUM ('PENDING', 'ATTACHED', 'FAILED');

-- CreateEnum
CREATE TYPE "LeadStage" AS ENUM ('NEW', 'CONTACTED', 'QUALIFIED', 'APPOINTMENT', 'NEGOTIATION', 'WON', 'LOST');

-- CreateEnum
CREATE TYPE "LeadActivityType" AS ENUM ('CALL', 'WHATSAPP', 'EMAIL', 'MEETING', 'NOTE', 'STAGE_CHANGE', 'ASSIGNMENT', 'FOLLOW_UP_SCHEDULED', 'FOLLOW_UP_COMPLETED');

-- CreateEnum
CREATE TYPE "PerformanceEventType" AS ENUM ('IMPRESSION', 'LISTING_VIEW', 'PHONE_REVEAL', 'CALL_CLICK', 'WHATSAPP_CLICK', 'EMAIL_CLICK', 'ENQUIRY_SUBMITTED', 'FAVOURITE', 'SHARE', 'MEDIA_INTERACTION', 'RETURN_VISIT');

-- CreateEnum
CREATE TYPE "NotificationPriority" AS ENUM ('URGENT', 'ACTION_NEEDED', 'INFORMATION', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "DealClaimStatus" AS ENUM ('SUBMITTED', 'MORE_INFO_REQUIRED', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "DealType" AS ENUM ('SALE', 'RENTAL', 'CHARTER');

-- CreateEnum
CREATE TYPE "CompanyOnboardingStep" AS ENUM ('SELECT_CATEGORIES', 'UPLOAD_DOCUMENTS', 'COMPANY_PROFILE', 'SUBMITTED', 'COMPLETED');

-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'agent',
    "companyId" TEXT,
    "phone" TEXT,
    "brn" TEXT,
    "permissions" JSONB,
    "banned" BOOLEAN NOT NULL DEFAULT false,
    "banReason" TEXT,
    "banExpires" TIMESTAMP(3),

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,
    "role" TEXT,
    "companyId" TEXT,
    "impersonatedBy" TEXT,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "companies" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "onboardingStep" "CompanyOnboardingStep" NOT NULL DEFAULT 'SELECT_CATEGORIES',
    "onboardingCompletedAt" TIMESTAMP(3),
    "status" "CompanyStatus" NOT NULL DEFAULT 'DRAFT',
    "rejectionReason" TEXT,
    "category" "CompanyCategory" NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT,
    "description" TEXT,
    "address" TEXT,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "websiteUrl" TEXT,
    "socialMedia" JSONB,
    "companyLogoUrl" TEXT,
    "coverImageUrl" TEXT,
    "listingLogoUrl" TEXT,
    "languages" TEXT[],
    "leadApiKey" TEXT,
    "officeHoursStart" TEXT,
    "officeHoursEnd" TEXT,
    "timezone" TEXT DEFAULT 'Asia/Dubai',
    "leadSlaMinutes" INTEGER NOT NULL DEFAULT 60,
    "assignedReviewerId" TEXT,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_documents" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "companyId" TEXT NOT NULL,
    "category" "CompanyCategory",
    "documentType" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "status" "DocumentStatus" NOT NULL DEFAULT 'UPLOADED',
    "documentNumber" TEXT,
    "issuingAuthority" TEXT,
    "issueDate" TIMESTAMP(3),
    "expiryDate" TIMESTAMP(3),
    "reviewNote" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,

    CONSTRAINT "company_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_profiles" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    "displayName" TEXT,
    "bio" TEXT,
    "photoUrl" TEXT,
    "phone" TEXT,
    "whatsapp" TEXT,
    "email" TEXT,
    "languages" TEXT[],
    "specialities" "CompanyCategory"[],
    "credentials" JSONB,
    "showPhone" BOOLEAN NOT NULL DEFAULT true,
    "showWhatsapp" BOOLEAN NOT NULL DEFAULT true,
    "showEmail" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "agent_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invitations" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "companyId" TEXT,
    "email" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "token" TEXT NOT NULL,
    "sentById" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "permissions" JSONB,

    CONSTRAINT "invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listings" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "publicRef" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "CompanyCategory" NOT NULL,
    "assetType" "AssetType" NOT NULL,
    "offeringType" "OfferingType" NOT NULL,
    "salePrice" DECIMAL(15,2),
    "annualRent" DECIMAL(15,2),
    "monthlyRent" DECIMAL(15,2),
    "dailyRate" DECIMAL(15,2),
    "charterRate" DECIMAL(15,2),
    "currency" "Currency" NOT NULL DEFAULT 'AED',
    "priceOnRequest" BOOLEAN NOT NULL DEFAULT false,
    "negotiable" BOOLEAN NOT NULL DEFAULT false,
    "country" TEXT,
    "city" TEXT,
    "area" TEXT,
    "address" TEXT,
    "hideExactLocation" BOOLEAN NOT NULL DEFAULT false,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "operatingBase" TEXT,
    "coverImageUrl" TEXT,
    "photoUrls" TEXT[],
    "videoUrl" TEXT,
    "vrTourUrl" TEXT,
    "floorPlanUrls" TEXT[],
    "approvalStatus" "ApprovalStatus" NOT NULL DEFAULT 'DRAFT',
    "publicationStatus" "PublicationStatus" NOT NULL DEFAULT 'UNPUBLISHED',
    "isFlagged" BOOLEAN NOT NULL DEFAULT false,
    "adminRejectionReason" TEXT,
    "submittedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "licenseNumber" TEXT,
    "internalReferenceCode" TEXT,
    "primaryEmail" TEXT,
    "primaryPhone" TEXT,
    "companyId" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "reviewedById" TEXT,
    "assignedReviewerId" TEXT,
    "deletedAt" TIMESTAMP(3),
    "deletedById" TEXT,
    "pendingChanges" JSONB,
    "pendingChangesAt" TIMESTAMP(3),
    "pendingChangesById" TEXT,

    CONSTRAINT "listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "availability" (
    "id" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "listingId" TEXT NOT NULL,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "confirmedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nextConfirmDue" TIMESTAMP(3) NOT NULL,
    "unavailableUntil" TIMESTAMP(3),
    "notes" TEXT,

    CONSTRAINT "availability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listing_permits" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "listingId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "documentKey" TEXT NOT NULL,
    "expiresOn" DATE NOT NULL,
    "status" "PermitStatus" NOT NULL DEFAULT 'PENDING',
    "submittedById" TEXT NOT NULL,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,

    CONSTRAINT "listing_permits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "real_estate_listings" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "propertyType" TEXT NOT NULL,
    "emirate" TEXT,
    "community" TEXT,
    "building" TEXT,
    "bedrooms" INTEGER,
    "bathrooms" INTEGER,
    "builtUpArea" DOUBLE PRECISION,
    "plotArea" DOUBLE PRECISION,
    "floor" INTEGER,
    "totalFloors" INTEGER,
    "parking" INTEGER,
    "furnished" BOOLEAN NOT NULL DEFAULT false,
    "completionStatus" TEXT,
    "developer" TEXT,
    "paymentPlan" TEXT,
    "serviceCharge" DECIMAL(10,2),
    "views" TEXT[],
    "outdoor" TEXT[],
    "indoor" TEXT[],
    "communityFeatures" TEXT[],
    "amenities" TEXT[],
    "propertyTags" TEXT[],

    CONSTRAINT "real_estate_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "car_listings" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "make" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "variant" TEXT,
    "year" INTEGER NOT NULL,
    "mileage" INTEGER,
    "condition" TEXT NOT NULL,
    "bodyType" TEXT,
    "transmission" TEXT,
    "fuelType" TEXT,
    "engineSize" TEXT,
    "horsepower" INTEGER,
    "exteriorColor" TEXT,
    "interiorColor" TEXT,
    "doors" INTEGER,
    "seats" INTEGER,
    "regionalSpec" TEXT,
    "warranty" BOOLEAN NOT NULL DEFAULT false,
    "serviceHistory" BOOLEAN NOT NULL DEFAULT false,
    "registrationYear" INTEGER,
    "plateNumber" TEXT,
    "chassisNumber" TEXT,
    "options" TEXT[],
    "rentalTerms" TEXT,

    CONSTRAINT "car_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "yacht_listings" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "builder" TEXT,
    "model" TEXT,
    "year" INTEGER,
    "lengthFt" DOUBLE PRECISION,
    "beamFt" DOUBLE PRECISION,
    "draftFt" DOUBLE PRECISION,
    "hullMaterial" TEXT,
    "cabins" INTEGER,
    "guestCapacity" INTEGER,
    "crewCapacity" INTEGER,
    "crewIncluded" BOOLEAN NOT NULL DEFAULT false,
    "engineHours" INTEGER,
    "engines" TEXT,
    "flag" TEXT,
    "registrationNumber" TEXT,
    "classification" TEXT,
    "navigation" TEXT[],
    "amenities" TEXT[],
    "charterAvailability" TEXT,
    "homePort" TEXT,

    CONSTRAINT "yacht_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "private_aviation_listings" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "manufacturer" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "year" INTEGER,
    "serialNumber" TEXT,
    "registrationTail" TEXT,
    "totalHours" INTEGER,
    "engineHours" INTEGER,
    "passengerCapacity" INTEGER,
    "rangeNm" INTEGER,
    "avionics" TEXT,
    "engineModel" TEXT,
    "interiorConfig" TEXT,
    "interiorDetails" TEXT,
    "maintenanceHistory" TEXT,
    "lastInspectionDate" TIMESTAMP(3),
    "amenities" TEXT[],

    CONSTRAINT "private_aviation_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "collectible_listings" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "makerOrArtist" TEXT,
    "referenceNumber" TEXT,
    "year" INTEGER,
    "condition" TEXT,
    "dimensions" TEXT,
    "edition" TEXT,
    "serialNumber" TEXT,
    "certificateOfAuthenticity" BOOLEAN NOT NULL DEFAULT false,
    "provenanceDescription" TEXT,
    "custodyDetails" TEXT,
    "movement" TEXT,
    "caseMaterial" TEXT,
    "caseSizeMm" DOUBLE PRECISION,
    "dialColor" TEXT,
    "strapMaterial" TEXT,
    "waterResistance" TEXT,

    CONSTRAINT "collectible_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_reviews" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "listingId" TEXT,
    "reviewerId" TEXT NOT NULL,
    "decision" "ApprovalStatus" NOT NULL,
    "internalNote" TEXT,
    "partnerReason" TEXT,
    "submittedVersion" JSONB,

    CONSTRAINT "approval_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_comments" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewId" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    "comment" TEXT NOT NULL,
    "isVisibleToPartner" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "review_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "status_history" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "listingId" TEXT,
    "companyId" TEXT,
    "fromStatus" TEXT NOT NULL,
    "toStatus" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "reason" TEXT,

    CONSTRAINT "status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quality_rules" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "category" "CompanyCategory",
    "assetType" "AssetType",
    "offeringType" "OfferingType",
    "component" TEXT NOT NULL,
    "maxPoints" INTEGER NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "checks" JSONB NOT NULL,

    CONSTRAINT "quality_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quality_snapshots" (
    "id" TEXT NOT NULL,
    "calculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "listingId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "rating" TEXT NOT NULL,
    "breakdown" JSONB NOT NULL,
    "previousScore" INTEGER,
    "ruleVersion" INTEGER,

    CONSTRAINT "quality_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rank_rules" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "category" "CompanyCategory",
    "offeringType" "OfferingType",
    "component" TEXT NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "rank_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rank_snapshots" (
    "id" TEXT NOT NULL,
    "calculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "listingId" TEXT NOT NULL,
    "visibilityLevel" TEXT NOT NULL,
    "percentile" DOUBLE PRECISION,
    "rank" INTEGER,
    "totalCompeting" INTEGER,
    "reasons" JSONB NOT NULL,
    "breakdown" JSONB NOT NULL,
    "eligibilityPassed" BOOLEAN NOT NULL DEFAULT false,
    "eligibilityReasons" JSONB,
    "ruleVersion" INTEGER,

    CONSTRAINT "rank_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leads" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "listingId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "assignedToId" TEXT,
    "stage" "LeadStage" NOT NULL DEFAULT 'NEW',
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT,
    "customerEmail" TEXT,
    "customerCountry" TEXT,
    "preferredContact" TEXT,
    "consentRecorded" BOOLEAN NOT NULL DEFAULT false,
    "message" TEXT,
    "sourcePage" TEXT,
    "sourceForm" TEXT,
    "utmSource" TEXT,
    "utmMedium" TEXT,
    "utmCampaign" TEXT,
    "utmContent" TEXT,
    "deviceType" TEXT,
    "customerCountryCode" TEXT,
    "firstOpenedAt" TIMESTAMP(3),
    "firstRespondedAt" TIMESTAMP(3),
    "lastActivityAt" TIMESTAMP(3),
    "nextFollowUpAt" TIMESTAMP(3),
    "budget" DECIMAL(15,2),
    "currency" "Currency" NOT NULL DEFAULT 'AED',
    "timeframe" TEXT,
    "intent" TEXT,
    "outcome" TEXT,
    "outcomeNote" TEXT,
    "isDuplicate" BOOLEAN NOT NULL DEFAULT false,
    "duplicateOfId" TEXT,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lead_activities" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leadId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "type" "LeadActivityType" NOT NULL,
    "note" TEXT,
    "metadata" JSONB,

    CONSTRAINT "lead_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "follow_ups" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leadId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "completedAt" TIMESTAMP(3),
    "cancelled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "follow_ups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "performance_events" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "listingId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "eventType" "PerformanceEventType" NOT NULL,
    "sessionRef" TEXT,
    "isAuthenticated" BOOLEAN NOT NULL DEFAULT false,
    "searchQuery" TEXT,
    "searchFilters" JSONB,
    "sourcePage" TEXT,
    "utmSource" TEXT,
    "utmMedium" TEXT,
    "utmCampaign" TEXT,
    "deviceType" TEXT,
    "countryCode" TEXT,
    "isStaff" BOOLEAN NOT NULL DEFAULT false,
    "isSuspicious" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "performance_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_rollups" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "listingId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "impressions" INTEGER NOT NULL DEFAULT 0,
    "views" INTEGER NOT NULL DEFAULT 0,
    "phoneReveals" INTEGER NOT NULL DEFAULT 0,
    "callClicks" INTEGER NOT NULL DEFAULT 0,
    "whatsappClicks" INTEGER NOT NULL DEFAULT 0,
    "emailClicks" INTEGER NOT NULL DEFAULT 0,
    "enquiries" INTEGER NOT NULL DEFAULT 0,
    "favourites" INTEGER NOT NULL DEFAULT 0,
    "clickThroughRate" DOUBLE PRECISION,
    "enquiryConversionRate" DOUBLE PRECISION,

    CONSTRAINT "daily_rollups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_exports" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "requestedById" TEXT NOT NULL,
    "companyId" TEXT,
    "reportType" TEXT NOT NULL,
    "filters" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "fileUrl" TEXT,
    "expiresAt" TIMESTAMP(3),
    "errorMessage" TEXT,

    CONSTRAINT "report_exports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "priority" "NotificationPriority" NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "actionUrl" TEXT,
    "readAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "dedupeKey" TEXT,
    "occurrences" INTEGER NOT NULL DEFAULT 1,
    "lastTriggeredAt" TIMESTAMP(3),
    "emailPending" BOOLEAN NOT NULL DEFAULT true,
    "deliveredInApp" BOOLEAN NOT NULL DEFAULT false,
    "deliveredEmail" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" TEXT NOT NULL,
    "companyId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "previousValue" JSONB,
    "newValue" JSONB,
    "reason" TEXT,
    "requestRef" TEXT,
    "ipAddress" TEXT,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "file_access_logs" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT,
    "entityId" TEXT,

    CONSTRAINT "file_access_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "uploads" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "key" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "status" "UploadStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "uploads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_notes" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "entityType" TEXT NOT NULL,
    "companyId" TEXT,
    "listingId" TEXT,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "isInternal" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "review_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_claims" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "leadId" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "submittedById" TEXT NOT NULL,
    "dealType" "DealType" NOT NULL,
    "value" DECIMAL(15,2) NOT NULL,
    "currency" "Currency" NOT NULL DEFAULT 'AED',
    "transactionDate" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "evidence" JSONB NOT NULL,
    "status" "DealClaimStatus" NOT NULL DEFAULT 'SUBMITTED',
    "reviewerId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "decisionReason" TEXT,

    CONSTRAINT "deal_claims_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_settings" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" TEXT,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "_ListingSecondaryAgents" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_ListingSecondaryAgents_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "session_userId_idx" ON "session"("userId");

-- CreateIndex
CREATE INDEX "account_userId_idx" ON "account"("userId");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "companies_name_key" ON "companies"("name");

-- CreateIndex
CREATE UNIQUE INDEX "companies_slug_key" ON "companies"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "companies_leadApiKey_key" ON "companies"("leadApiKey");

-- CreateIndex
CREATE INDEX "company_documents_companyId_documentType_idx" ON "company_documents"("companyId", "documentType");

-- CreateIndex
CREATE INDEX "company_documents_status_expiryDate_idx" ON "company_documents"("status", "expiryDate");

-- CreateIndex
CREATE UNIQUE INDEX "agent_profiles_userId_key" ON "agent_profiles"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "invitations_token_key" ON "invitations"("token");

-- CreateIndex
CREATE INDEX "invitations_token_idx" ON "invitations"("token");

-- CreateIndex
CREATE INDEX "invitations_email_companyId_idx" ON "invitations"("email", "companyId");

-- CreateIndex
CREATE UNIQUE INDEX "listings_slug_key" ON "listings"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "listings_publicRef_key" ON "listings"("publicRef");

-- CreateIndex
CREATE INDEX "listings_companyId_idx" ON "listings"("companyId");

-- CreateIndex
CREATE INDEX "listings_category_idx" ON "listings"("category");

-- CreateIndex
CREATE INDEX "listings_approvalStatus_publicationStatus_idx" ON "listings"("approvalStatus", "publicationStatus");

-- CreateIndex
CREATE INDEX "listings_creatorId_idx" ON "listings"("creatorId");

-- CreateIndex
CREATE UNIQUE INDEX "availability_listingId_key" ON "availability"("listingId");

-- CreateIndex
CREATE INDEX "listing_permits_listingId_status_idx" ON "listing_permits"("listingId", "status");

-- CreateIndex
CREATE INDEX "listing_permits_status_expiresOn_idx" ON "listing_permits"("status", "expiresOn");

-- CreateIndex
CREATE UNIQUE INDEX "real_estate_listings_listingId_key" ON "real_estate_listings"("listingId");

-- CreateIndex
CREATE INDEX "real_estate_listings_propertyType_idx" ON "real_estate_listings"("propertyType");

-- CreateIndex
CREATE UNIQUE INDEX "car_listings_listingId_key" ON "car_listings"("listingId");

-- CreateIndex
CREATE INDEX "car_listings_make_model_idx" ON "car_listings"("make", "model");

-- CreateIndex
CREATE UNIQUE INDEX "yacht_listings_listingId_key" ON "yacht_listings"("listingId");

-- CreateIndex
CREATE INDEX "yacht_listings_builder_model_idx" ON "yacht_listings"("builder", "model");

-- CreateIndex
CREATE UNIQUE INDEX "private_aviation_listings_listingId_key" ON "private_aviation_listings"("listingId");

-- CreateIndex
CREATE INDEX "private_aviation_listings_manufacturer_model_idx" ON "private_aviation_listings"("manufacturer", "model");

-- CreateIndex
CREATE UNIQUE INDEX "collectible_listings_listingId_key" ON "collectible_listings"("listingId");

-- CreateIndex
CREATE INDEX "approval_reviews_listingId_idx" ON "approval_reviews"("listingId");

-- CreateIndex
CREATE INDEX "approval_reviews_reviewerId_idx" ON "approval_reviews"("reviewerId");

-- CreateIndex
CREATE INDEX "review_comments_reviewId_idx" ON "review_comments"("reviewId");

-- CreateIndex
CREATE INDEX "status_history_entityType_entityId_idx" ON "status_history"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "status_history_listingId_idx" ON "status_history"("listingId");

-- CreateIndex
CREATE INDEX "status_history_companyId_idx" ON "status_history"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "quality_rules_category_component_version_key" ON "quality_rules"("category", "component", "version");

-- CreateIndex
CREATE UNIQUE INDEX "quality_snapshots_listingId_key" ON "quality_snapshots"("listingId");

-- CreateIndex
CREATE UNIQUE INDEX "rank_rules_category_component_version_key" ON "rank_rules"("category", "component", "version");

-- CreateIndex
CREATE UNIQUE INDEX "rank_snapshots_listingId_key" ON "rank_snapshots"("listingId");

-- CreateIndex
CREATE INDEX "leads_companyId_idx" ON "leads"("companyId");

-- CreateIndex
CREATE INDEX "leads_listingId_idx" ON "leads"("listingId");

-- CreateIndex
CREATE INDEX "leads_assignedToId_idx" ON "leads"("assignedToId");

-- CreateIndex
CREATE INDEX "leads_stage_idx" ON "leads"("stage");

-- CreateIndex
CREATE INDEX "lead_activities_leadId_idx" ON "lead_activities"("leadId");

-- CreateIndex
CREATE INDEX "follow_ups_leadId_idx" ON "follow_ups"("leadId");

-- CreateIndex
CREATE INDEX "follow_ups_scheduledAt_idx" ON "follow_ups"("scheduledAt");

-- CreateIndex
CREATE INDEX "performance_events_listingId_eventType_idx" ON "performance_events"("listingId", "eventType");

-- CreateIndex
CREATE INDEX "performance_events_companyId_createdAt_idx" ON "performance_events"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "performance_events_createdAt_idx" ON "performance_events"("createdAt");

-- CreateIndex
CREATE INDEX "daily_rollups_companyId_date_idx" ON "daily_rollups"("companyId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "daily_rollups_date_listingId_key" ON "daily_rollups"("date", "listingId");

-- CreateIndex
CREATE INDEX "report_exports_requestedById_idx" ON "report_exports"("requestedById");

-- CreateIndex
CREATE INDEX "notifications_userId_readAt_idx" ON "notifications"("userId", "readAt");

-- CreateIndex
CREATE INDEX "notifications_userId_dedupeKey_idx" ON "notifications"("userId", "dedupeKey");

-- CreateIndex
CREATE INDEX "audit_logs_entityType_entityId_idx" ON "audit_logs"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "audit_logs_actorId_idx" ON "audit_logs"("actorId");

-- CreateIndex
CREATE INDEX "audit_logs_companyId_idx" ON "audit_logs"("companyId");

-- CreateIndex
CREATE INDEX "file_access_logs_actorId_idx" ON "file_access_logs"("actorId");

-- CreateIndex
CREATE INDEX "file_access_logs_fileUrl_idx" ON "file_access_logs"("fileUrl");

-- CreateIndex
CREATE UNIQUE INDEX "uploads_key_key" ON "uploads"("key");

-- CreateIndex
CREATE INDEX "uploads_userId_status_idx" ON "uploads"("userId", "status");

-- CreateIndex
CREATE INDEX "uploads_status_createdAt_idx" ON "uploads"("status", "createdAt");

-- CreateIndex
CREATE INDEX "review_notes_companyId_idx" ON "review_notes"("companyId");

-- CreateIndex
CREATE INDEX "review_notes_listingId_idx" ON "review_notes"("listingId");

-- CreateIndex
CREATE UNIQUE INDEX "deal_claims_leadId_key" ON "deal_claims"("leadId");

-- CreateIndex
CREATE INDEX "deal_claims_companyId_status_idx" ON "deal_claims"("companyId", "status");

-- CreateIndex
CREATE INDEX "deal_claims_listingId_idx" ON "deal_claims"("listingId");

-- CreateIndex
CREATE INDEX "deal_claims_agentId_status_idx" ON "deal_claims"("agentId", "status");

-- CreateIndex
CREATE INDEX "deal_claims_status_createdAt_idx" ON "deal_claims"("status", "createdAt");

-- CreateIndex
CREATE INDEX "_ListingSecondaryAgents_B_index" ON "_ListingSecondaryAgents"("B");

-- AddForeignKey
ALTER TABLE "user" ADD CONSTRAINT "user_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_assignedReviewerId_fkey" FOREIGN KEY ("assignedReviewerId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_documents" ADD CONSTRAINT "company_documents_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_profiles" ADD CONSTRAINT "agent_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_sentById_fkey" FOREIGN KEY ("sentById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_assignedReviewerId_fkey" FOREIGN KEY ("assignedReviewerId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability" ADD CONSTRAINT "availability_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_permits" ADD CONSTRAINT "listing_permits_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_permits" ADD CONSTRAINT "listing_permits_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_permits" ADD CONSTRAINT "listing_permits_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "real_estate_listings" ADD CONSTRAINT "real_estate_listings_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "car_listings" ADD CONSTRAINT "car_listings_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "yacht_listings" ADD CONSTRAINT "yacht_listings_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "private_aviation_listings" ADD CONSTRAINT "private_aviation_listings_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collectible_listings" ADD CONSTRAINT "collectible_listings_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_reviews" ADD CONSTRAINT "approval_reviews_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_reviews" ADD CONSTRAINT "approval_reviews_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_comments" ADD CONSTRAINT "review_comments_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "approval_reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "status_history" ADD CONSTRAINT "status_history_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "status_history" ADD CONSTRAINT "status_history_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quality_snapshots" ADD CONSTRAINT "quality_snapshots_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rank_snapshots" ADD CONSTRAINT "rank_snapshots_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_activities" ADD CONSTRAINT "lead_activities_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_activities" ADD CONSTRAINT "lead_activities_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_events" ADD CONSTRAINT "performance_events_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "file_access_logs" ADD CONSTRAINT "file_access_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "uploads" ADD CONSTRAINT "uploads_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_notes" ADD CONSTRAINT "review_notes_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_notes" ADD CONSTRAINT "review_notes_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_notes" ADD CONSTRAINT "review_notes_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_claims" ADD CONSTRAINT "deal_claims_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_claims" ADD CONSTRAINT "deal_claims_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_claims" ADD CONSTRAINT "deal_claims_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_claims" ADD CONSTRAINT "deal_claims_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_claims" ADD CONSTRAINT "deal_claims_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_claims" ADD CONSTRAINT "deal_claims_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ListingSecondaryAgents" ADD CONSTRAINT "_ListingSecondaryAgents_A_fkey" FOREIGN KEY ("A") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ListingSecondaryAgents" ADD CONSTRAINT "_ListingSecondaryAgents_B_fkey" FOREIGN KEY ("B") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

