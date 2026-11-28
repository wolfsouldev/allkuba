import { test, expect } from "@playwright/test";
test("Flujo móvil: cliente, pedido, archivo, estado y permisos", async ({
  page,
  request,
}) => {
  await page.goto("/orders");
  await expect(page).toHaveURL(/login/);
  async function login(name: string, pwd: string) {
    await page.getByLabel("Nombre de usuario").fill(name);
    await page.getByLabel("Contraseña", { exact: true }).fill(pwd);
    await page.getByRole("button", { name: "Entrar al taller" }).click();
    await expect(
      page.getByRole("heading", { name: "Resumen del taller" }),
    ).toBeVisible();
  }
  await login(process.env.ADMIN_USERNAME!, process.env.ADMIN_PASSWORD!);
  await page.getByRole("link", { name: "Nuevo pedido" }).click();
  await page.getByLabel("Nombre del cliente").fill("Cliente de prueba");
  await page.getByLabel("Trabajo 1").fill("Marco de prueba");
  await page.getByLabel("Precio unitario").fill("12,50");
  await page.getByLabel("Cantidad").fill("2");
  await page.getByRole("button", { name: "Añadir trabajo" }).click();
  await page
    .getByLabel("Trabajo 2", { exact: true })
    .fill("Cristal sin valorar");
  await page.getByRole("button", { name: "Guardar pedido" }).click();
  await expect(page.getByText("Total: Por valorar")).toBeVisible();
  await page.getByRole("link", { name: "Editar pedido" }).click();
  await page.getByLabel("Precio unitario").nth(1).fill("0");
  await page.getByRole("button", { name: "Guardar pedido" }).click();
  await expect(page.getByText("Total: 25,00 USD")).toBeVisible();
  await page.getByLabel("Estado del pedido").selectOption("READY");
  await page.getByRole("button", { name: "Guardar estado" }).click();
  await expect(page.getByText("Estado guardado.")).toBeVisible();
  await page
    .getByLabel("Foto o plano")
    .setInputFiles({
      name: "plano.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n%%EOF"),
    });
  await page.getByRole("button", { name: "Adjuntar archivo" }).click();
  const file = page.getByRole("link", { name: "plano.pdf" });
  await expect(file).toBeVisible();
  const url = (await file.getAttribute("href"))!;
  expect((await request.get(url)).status()).toBe(401);
  expect((await page.request.get(url)).status()).toBe(200);
  await page.getByRole("link", { name: "Registrar movimiento" }).click();
  await page.getByLabel("Importe", { exact: true }).fill("5000");
  await page.getByRole("combobox", { name: "Moneda", exact: true }).selectOption("CUP");
  await page.getByLabel("CUP por 1 USD").fill("400");
  await page.getByRole("button", { name: "Guardar movimiento" }).click();
  await expect(page.getByText("Movimiento guardado.")).toBeVisible();
  await page.goto("/orders/1");
  await expect(
    page.getByText("Cobrado neto").getByText("12,50 USD"),
  ).toBeVisible();
  await page.goto("/finances");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Anular" }).click();
  await expect(page.getByText("Anulación · Cobro de pedido")).toBeVisible();
  await page.goto("/orders/1");
  await expect(
    page.getByText("Cobrado neto").getByText("0,00 USD"),
  ).toBeVisible();
  await page.goto("/settings/users");
  await page.getByLabel("Nombre", { exact: true }).fill("Trabajador QA");
  await page.getByLabel("Usuario", { exact: true }).fill("operario");
  await page.getByLabel("Contraseña inicial").fill("local-prueba-1234");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByText("Trabajador creado.")).toBeVisible();
  await page.getByRole("button", { name: "Salir" }).click();
  await login("operario", "local-prueba-1234");
  await page.goto("/settings/users");
  await expect(
    page.getByRole("heading", { name: "Página no disponible" }),
  ).toBeVisible();
  await page.goto("/orders/1");
  await expect(
    page.getByLabel("Estado del pedido").locator("option[value=CANCELLED]"),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Cobros y costes" }),
  ).toHaveCount(0);
  await page.goto("/finances");
  await expect(
    page.getByRole("heading", { name: "Página no disponible" }),
  ).toBeVisible();
  expect(
    (await request.post("/api/auth/sign-up/email", { data: {} })).status(),
  ).toBe(404);
});
