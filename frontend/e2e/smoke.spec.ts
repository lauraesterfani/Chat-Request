import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("smoke público do Chat Request", () => {
  test("página inicial renderiza sem erro de console ou rede", async ({ page }) => {
    const consoleErrors: string[] = [];
    const failedRequests: string[] = [];
    page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(message.text()); });
    page.on("requestfailed", (request) => failedRequests.push(`${request.method()} ${request.url()}`));
    await page.goto("/");
    await expect(page).toHaveTitle(/Chat Request|Login|Requerimento/i);
    await expect(page.locator("body")).toContainText(/Chat Request|Entrar|Login|requerimento/i);
    expect(consoleErrors, consoleErrors.join("\n")).toEqual([]);
    expect(failedRequests, failedRequests.join("\n")).toEqual([]);
  });

  test("atalho de teclado permite pular ao conteúdo principal", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Pular para o conteúdo principal" });
    await expect(skipLink).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#conteudo-principal")).toBeFocused();
  });

  test("páginas públicas não possuem violações críticas de acessibilidade", async ({ page }) => {
    await page.goto("/");
    const homeResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(homeResults.violations).toEqual([]);

    await page.goto("/login");
    const loginResults = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(loginResults.violations).toEqual([]);
  });

  test("login exibe validação para credenciais inválidas", async ({ page }) => {
    await page.route("**/api/login", async (route) => route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ message: "Credenciais inválidas." }),
    }));
    await page.goto("/login");
    const email = page.getByLabel("Matrícula");
    const password = page.getByLabel("Senha", { exact: true });
    await expect(email).toBeVisible();
    await email.fill("qa.invalid@example.test");
    await password.fill("senha-invalida");
    await page.locator('button[type="submit"]').click();
    await expect(page.locator("body")).toContainText(/inválid|incorret|erro|credencial/i);
  });

  test("catálogo público mostra serviços e orientações publicados", async ({ page }) => {
    await page.route("**/api/health", async (route) => route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ status: "ok", demo_mode: true }),
    }));
    await page.route("**/api/service-catalog", async (route) => route.fulfill({
      contentType: "application/json",
      body: JSON.stringify([{
        id: "service-1", name: "Declaração de matrícula", description: "Solicite sua declaração.", category: "Documentos", audience: "Estudantes", channel: "digital", channel_instructions: null, responsible_sector: "CRADT", documentation: { required: false, instructions: null },
      }]),
    }));
    await page.route("**/api/knowledge-articles", async (route) => route.fulfill({
      contentType: "application/json",
      body: JSON.stringify([{
        id: "article-1", title: "Como acompanhar", summary: "Consulte o andamento do pedido.", content: "Acompanhe pelo menu Meus pedidos.", category: "Acompanhamento", source_reference: null, published_at: "2026-09-12T12:00:00Z",
      }]),
    }));

    await page.goto("/servicos");
    await expect(page.getByRole("heading", { name: "Catálogo de serviços" })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("Catálogo de demonstração");
    await expect(page.getByText("Declaração de matrícula")).toBeVisible();
    await expect(page.getByText("Como acompanhar")).toBeVisible();
    await page.getByRole("textbox", { name: "Buscar serviços e orientações" }).fill("declaração");
    await expect(page.getByText("Declaração de matrícula")).toBeVisible();
    await expect(page.getByText("Como acompanhar")).not.toBeVisible();
  });

  test("serviço de canal externo orienta o aluno sem oferecer protocolo local", async ({ page }) => {
    await page.route("**/api/service-catalog", async (route) => route.fulfill({
      contentType: "application/json",
      body: JSON.stringify([{
        id: "service-external", name: "Orientação externa de QA", description: "Este serviço não é protocolado pelo Chat Request.", category: "Orientação", audience: "Estudantes", channel: "external", channel_instructions: "Use o canal oficial informado pela instituição.", responsible_sector: "CRADT", documentation: { required: false, instructions: null },
      }]),
    }));
    await page.route("**/api/knowledge-articles", async (route) => route.fulfill({ contentType: "application/json", body: "[]" }));

    await page.goto("/servicos");
    const serviceCard = page.locator("article").filter({ hasText: "Orientação externa de QA" });
    await expect(serviceCard).toContainText("Canal externo");
    await expect(serviceCard).toContainText("Use o canal oficial informado pela instituição.");
    await expect(serviceCard.getByRole("link", { name: "Acessar para solicitar" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Acessar conta" })).toBeVisible();
  });
});
