# Architecture

Browser (React + Vite) -> HTTP/JSON -> Django REST Framework -> Django ORM -> PostgreSQL.

The recommendation endpoint calls a separate service module. The current implementation is a rule-based educational baseline. A trained model can later replace the service without changing the frontend contract.

Core entities: Farmer 1-to-many Land; Farmer 1-to-many CropRecord; Land 1-to-many CropRecord; Farmer 1-to-many FinanceEntry; Farmer 1-to-many RecommendationLog.
