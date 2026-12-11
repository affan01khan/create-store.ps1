# System Design

## Architecture
```mermaid
flowchart LR
  B[Browser<br/>HTML, CSS, JavaScript SPA] -- JSON over HTTP --> S[Express server<br/>auth, validation, business rules]
  S --> D[(SQLite database)]
  S --> U[public/uploads<br/>product images]
```

## Entity-relationship diagram
```mermaid
erDiagram
  USERS ||--o{ ORDERS : places
  USERS ||--o{ REVIEWS : writes
  CATEGORIES ||--o{ PRODUCTS : contains
  PRODUCTS ||--o{ ORDER_ITEMS : "sold as"
  PRODUCTS ||--o{ REVIEWS : receives
  ORDERS ||--|{ ORDER_ITEMS : includes
  USERS {
    int id PK
    text name
    text email UK
    text password_hash
    text role "customer or admin"
    text created_at
  }
  CATEGORIES {
    int id PK
    text name UK
  }
  PRODUCTS {
    int id PK
    text name
    text description
    int price
    int stock
    int category_id FK
    text image
  }
  ORDERS {
    int id PK
    int user_id FK
    int total
    int discount
    int shipping
    text status "pending, processing, shipped, delivered, cancelled"
    text payment
    text payment_ref
    int paid
    text name
    text phone
    text address
    text city
  }
  ORDER_ITEMS {
    int id PK
    int order_id FK
    int product_id
    text name "snapshot at purchase"
    int price "snapshot at purchase"
    int qty
  }
  REVIEWS {
    int id PK
    int product_id FK
    int user_id FK
    int rating "1 to 5"
    text comment
  }
  EVENTS {
    int id PK
    text title
    text date
    text venue
    text city
    text lineup
  }
```

## Use cases
```mermaid
flowchart LR
  C((Customer)) --> R[Register / log in]
  C --> BR[Browse, search, filter, sort]
  C --> CA[Manage cart and wishlist]
  C --> CO[Checkout: COD, JazzCash, Easypaisa, bank]
  C --> TR[Track and cancel orders]
  C --> RV[Review products]
  A((Admin)) --> PM[Manage products and categories]
  A --> OM[Update order status, mark paid]
  A --> UM[Manage users and roles]
  A --> RP[Dashboard and CSV sales export]
```

## Checkout flow
1. Customer adds products to the cart (stored per account in the browser).
2. At checkout the browser sends only product ids and quantities. The server loads real prices, checks stock, applies the coupon and delivery rule, and saves the order in one database transaction.
3. For JazzCash, Easypaisa or bank transfer the customer enters a transaction ID. The admin verifies it and marks the order paid.
4. Cancelling a pending order (customer) or any order (admin) returns the items to stock.

## Security measures
Password hashing (bcrypt), signed HttpOnly session cookie, role checks on every admin route, prepared SQL statements, HTML escaping in the UI, Helmet security headers, rate limiting on login and register, server-side price and stock validation, CSV formula-injection protection.
