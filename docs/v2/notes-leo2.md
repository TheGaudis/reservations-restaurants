# LEO2 cash register: integration notes

Exploration on 24 November 2026. Nothing is decided or planned. One of the two restaurants runs a LEO2 register
(software by ATOO, web services by Leo2Web). This file records what LEO2 exposes and what an integration could look
like, so that v2 does not close the door on it.

Everything below comes from the public documentation. Nothing was tried against a register.

## What LEO2 exposes

The vendor documents an HTTP API at <https://api.leo2web.fr/>. It is the API of **Leo2Click**, LEO2's own
click-and-collect product: a cloud service that syncs with the register. A third party talks to the cloud, never to
the register itself.

| Capability | Call | Notes |
| --- | --- | --- |
| Send an order to the register | `type=order&method=atoo_post_order` | Lines reference a LEO2 product id, with unit price excl. and incl. VAT and the VAT rate. `payment: null` marks the order unpaid, « paiement sur place ». Customer: last name, postcode, email. |
| Add products to an open table | `type=table&method=atoo_post_table` | Table number, number of covers, a unique id against duplicates. |
| Order status | callback URL set in the Leo2Click admin, or `atoo_statelist_order` polling | 1 received, 2 validated, 3 in preparation, 4 ready, 6 problem, 8 cancelled, 9 collected. |
| Read the catalogue | `atoo_shop_product`, `atoo_shop_families`, `atoo_shop_message`, `atoo_shop_product_stock` | Products, incl.-VAT price, stock, option groups with a price supplement. |
| Write the catalogue and stock | `atoo_pilot` module: `set_products`, `set_products_mouvements`, `get_tva`… | On a page marked « doc à compléter ». |
| Statistics | `atoo_stat_*` modules | Aggregates over fixed windows (today, 7 days, 30 days…). |

Not documented anywhere: reading individual tickets or their lines, payments by method, Z closures, updating or
cancelling an order already sent, a customer account with a balance, an order line without a register product.

Access:

- Calls carry a shop id and an API key. Version 2 of the API also needs a bearer token, generated in the vendor's
  console by someone with a Leo2web account. A third party asks the shop or its reseller for it.
- Leo2Click and « vente externe » are licences activated by the reseller. Whether the school has them is unknown, and
  so is their price.
- No sandbox, rate limit or pricing is documented.

Third-party aggregators (Chift, Unified.to) list a LEO2 connector. Neither documents more than the vendor API does,
both are paid, and Unified.to covers the catalogue only. They add nothing here.

## What an integration could do

In rough order of value against effort:

1. **Send `items` bookings to the register as unpaid orders.** The cashier finds each pre-order on the register and
   settles it at pickup instead of typing it again. This is what the order API is built for.
2. **Mark a booking collected** from the status callback (state 9). A staff list then shows who has not come.
3. **Pick items from the register catalogue when opening a service**, with name, price and options prefilled. This
   also gives the product id that point 1 needs.
4. **`menu` bookings**: an order of n × a « menu » product per price tier (student, staff, external), or a table add.
   Depends on how the restaurant rings up a seated service today.

Not possible with the documented API: learning from the register that a booking was paid, or how; reconciling the
day's takings against the bookings.

## How it would fit the v2 design

- **Convex stays the source of truth for stock and capacity.** LEO2 stock reaches Leo2Click on a periodic sync and the
  vendor warns about overselling under load. The booking mutation keeps its transactional counter; the register only
  receives orders.
- **Send once, after `closesAt`.** No call updates or cancels a sent order, and a user can edit or cancel until the
  cutoff. A scheduled Convex action sends the active bookings of a service when it closes. A booking that staff add or
  change after the cutoff is the open case: send it as a new order, or leave it to the cashier.
- **Calls go out from a Convex action; the callback comes in on a Convex HTTP action.** The API key and token live in
  the deployment's environment variables, never in a table or in the client.
- **Prices.** The register's reference price is the incl.-VAT unit price, which is what bookings already store in
  cents. The order also wants the excl.-VAT price and the rate: a VAT rate per item, read from the register.
- **Schema additions, all optional**, so nothing has to exist now: a LEO2 shop id on `restaurants`, a LEO2 product id
  (and option ids, where an option has a price) on `items`, and on `bookings` the LEO2 order id, its last state and the
  time it was sent.
- **Testing.** No sandbox is documented, and an order sent to the real shop lands on the real register. Tests run
  against a fake of the API; a real call is Quentin's or Florian's, like the other production actions.

The one v2 choice this leans on: `items` rows are created per service. Point 3 would favour picking them from a
catalogue. Nothing to change now; a product id on the row is enough.

## To find out before planning anything

From Florian:

- Which restaurant has the register, and what the staff do with it today for pre-orders and for a seated service.
- What he wants from it: no retyping at the till, knowing who paid, or the catalogue in one place.
- Whether the register is online, which LEO2 version it runs, and who the reseller is.

From the reseller or Leo2Web:

- Whether the Leo2Click or « vente externe » licence is active, and what it costs.
- An API key and token, and whether a test shop exists.
- How an unpaid order appears to the cashier, and whether a sent order can be cancelled.
- Whether the customer postcode, mandatory in the order, can be the school's.
