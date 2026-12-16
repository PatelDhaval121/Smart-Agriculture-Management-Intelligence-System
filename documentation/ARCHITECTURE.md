# Architecture

Browser (React + Vite) -> HTTP/JSON with DRF token authentication -> Django REST Framework -> Django ORM -> PostgreSQL.

The recommendation endpoint calls a separate service module. The current implementation is a rule-based educational baseline. A trained model can later replace the service without changing the frontend contract.

Core entities: User 1-to-1 Farmer; Farmer 1-to-many Land, CropRecord, and FinanceEntry; Land 1-to-many CropRecord; CropRecord 1-to-many crop-linked FinanceEntry; Farmer 1-to-many RecommendationLog.

Farmer API requests are scoped to the authenticated farmer; staff accounts can access all farm records and sign in to the dashboard. Weather and market observations are shared reference data: farmers can read them, while staff manage them. Existing farmer records without an account remain unassigned and are not automatically claimed during registration.
