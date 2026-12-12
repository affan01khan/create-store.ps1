# Test Cases

Run all automated tests with `npm test` (the server starts on a temporary database, so your data is never touched).

| ID | Area | Scenario | Expected result | Type |
|----|------|----------|-----------------|------|
| TC01 | Config | Payment options requested | Cash on Delivery is available | Automated |
| TC02 | Register | Invalid email or short password | 400 error | Automated |
| TC03 | Register | Valid details, then a duplicate email | Account created; duplicate gets 409 | Automated |
| TC04 | Login | Wrong password | 401 error | Automated |
| TC05 | Catalogue | List, search "hood", sort by price | Correct matches and order | Automated |
| TC06 | Orders | Order while logged out | 401 error | Automated |
| TC07 | Orders | 2 items with WELCOME10 | Total = subtotal - 10% + delivery rule; stock reduced by 2 | Automated |
| TC08 | Orders | Sold-out item or quantity above stock | 400 error | Automated |
| TC09 | Payment | JazzCash without ID; unknown method; JazzCash with ID | 400; 400; 200 | Automated |
| TC10 | Orders | Customer cancels pending order | Order cancelled and stock restored | Automated |
| TC11 | Security | Customer or guest opens admin API | 403 / 401 | Automated |
| TC12 | Admin | Stats, add valid product, add invalid product, delete | Success, 400 for invalid | Automated |
| TC13 | Admin | Change order status; invalid status; export CSV | 200; 400; CSV file | Automated |
| TC14 | Reviews | Review while logged out; rating 9; rating 5 | 401; 400; 200 | Automated |
| TC15 | UI | Resize browser to phone width | Menu button appears, layout stacks | Manual |
| TC16 | UI | User A adds items, logs out, user B logs in | B's cart is empty | Manual |
| TC17 | UI | Place an order with each payment method | Order confirmed; reference visible to admin | Manual |
| TC18 | UI | Admin uploads a product picture | Picture shows on shop and product page | Manual |
| TC19 | UI | Open `#/admin` as a customer | Redirected to login | Manual |
| TC20 | Coupons | Create, duplicate, expired, minimum-order, switch off, delete; customer access | Correct 200 / 400 / 409 / 403 | Automated |
| TC21 | Products | Hide product, order hidden product, copy, negative stock | Hidden from shop, order refused, 400 for bad stock | Automated |
| TC22 | Dashboard | Statistics fields and customer count | Daily sales, average, awaiting payment, recent orders | Automated |
| TC23 | UI | Quick add, price filter, load more, print invoice | Cart updates, filters apply, invoice prints | Manual |
