import { createFileRoute, redirect } from "@tanstack/react-router";

// The order page of a takeaway day, before ordering moved onto the page of the day: an old link (an e-mail, a
// bookmark) lands there.
export const Route = createFileRoute("/$restaurant/$date_/book")({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/$restaurant/$date",
      params: { restaurant: params.restaurant, date: params.date },
      replace: true,
    });
  },
});
