import { describe, expect, it } from "vitest";
import { page, userEvent } from "vitest/browser";

import type { ItemRefusal } from "@/features/staff/item-errors";
import { itemValues, type ItemInput } from "@/features/staff/item-rules";
import { ItemForm } from "@/features/staff/ItemForm";
import { renderWithProviders } from "@/test/render";
import { FILLING } from "@/test/services";
import { staffItem } from "@/test/staff-services";

async function renderForm(
  initial = itemValues(null),
  ordered = 0,
  answer: () => Promise<ItemRefusal | null> = () => Promise.resolve(null),
) {
  const sent: ItemInput[] = [];
  await renderWithProviders(
    <ItemForm
      initial={initial}
      ordered={ordered}
      submitLabel="Ajouter le plat"
      onSubmit={(item) => {
        sent.push(item);
        return answer();
      }}
    />,
    { accent: "r2" },
  );
  return sent;
}

const name = () => page.getByRole("textbox", { name: "Nom du plat" });
const price = () => page.getByRole("textbox", { name: "Prix d'une portion" });
const stock = () => page.getByRole("textbox", { name: "Quantité préparée" });
const submit = () => page.getByRole("button", { name: "Ajouter le plat" });

describe("ItemForm", () => {
  it("sends an item with an option, its rule turned into bounds", async () => {
    const sent = await renderForm();
    await userEvent.fill(name(), " Lasagnes ");
    await userEvent.fill(price(), "4,5");
    await userEvent.fill(stock(), "12");
    await userEvent.click(page.getByRole("button", { name: "Ajouter une option" }));
    await userEvent.fill(page.getByRole("textbox", { name: "Nom de l'option" }), "Garniture");
    await userEvent.fill(page.getByRole("textbox", { name: "Choix 1" }), "Frites");
    await userEvent.fill(page.getByRole("textbox", { name: "Choix 2" }), "Salade");
    await userEvent.click(page.getByRole("button", { name: "Ajouter un choix" }));
    await userEvent.fill(page.getByRole("textbox", { name: "Choix 3" }), "Riz");
    await userEvent.click(page.getByRole("radio", { name: "Plusieurs" }));
    await userEvent.click(submit());
    await expect.poll(() => sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      name: "Lasagnes",
      price: 450,
      stock: 12,
      optionGroups: [
        {
          label: "Garniture",
          min: 0,
          max: 3,
          choices: [{ label: "Frites" }, { label: "Salade" }, { label: "Riz" }],
        },
      ],
    });
  });

  it("asks for the name of an empty option and of its empty choices before sending", async () => {
    const sent = await renderForm();
    await userEvent.fill(name(), "Lasagnes");
    await userEvent.fill(price(), "4,50");
    await userEvent.fill(stock(), "12");
    await userEvent.click(page.getByRole("button", { name: "Ajouter une option" }));
    await userEvent.click(submit());
    await expect
      .element(page.getByRole("textbox", { name: "Nom de l'option" }))
      .toHaveAccessibleDescription("Nommez l'option (ex. Garniture).");
    await expect
      .element(page.getByRole("textbox", { name: "Choix 1" }))
      .toHaveAccessibleDescription("Nommez ce choix, ou retirez-le.");
    expect(sent).toStrictEqual([]);
  });

  it("keeps the ids of the choices an item had, and refuses a stock under the portions ordered", async () => {
    const sent = await renderForm(
      itemValues(staffItem("Lasagnes", { stock: 10, ordered: 7, optionGroups: [FILLING] })),
      7,
    );
    await userEvent.fill(stock(), "6");
    await userEvent.click(submit());
    await expect
      .element(stock())
      .toHaveAccessibleDescription(
        "Indiquez au moins 7 portions : elles sont déjà commandées. 7 portions déjà commandées.",
      );
    await userEvent.fill(stock(), "8");
    await userEvent.click(page.getByRole("button", { name: "Retirer le choix 2" }));
    await userEvent.click(submit());
    await expect.poll(() => sent).toHaveLength(1);
    expect(sent[0]?.optionGroups).toStrictEqual([
      {
        id: "filling",
        label: "Garniture",
        min: 1,
        max: 1,
        choices: [{ id: "fries", label: "Frites" }],
      },
    ]);
  });

  it("shows a refusal of the server under its field", async () => {
    await renderForm(itemValues(staffItem("Lasagnes", { stock: 10, ordered: 7 })), 7, () =>
      Promise.resolve("stockBelowOrdered"),
    );
    await userEvent.click(submit());
    await expect
      .element(stock())
      .toHaveAccessibleDescription(
        "Des portions ont été commandées entre-temps : indiquez au moins le nombre de portions commandées. 7 portions déjà commandées.",
      );
  });
});
