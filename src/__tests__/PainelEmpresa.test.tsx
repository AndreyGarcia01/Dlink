import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PainelEmpresa from "../componentes/PainelEmpresa";
import { api } from "../services/api";

vi.mock("../services/api", () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() },
}));

const get = vi.mocked(api.get);
const post = vi.mocked(api.post);
const put = vi.mocked(api.put);
const patch = vi.mocked(api.patch);

const vagaAtiva = {
  id: "j1",
  title: "Auxiliar Administrativo",
  description: "Rotinas de escritório",
  requirements: "Ensino médio",
  category: "Administração",
  status: "active",
  location: "Joinville",
  workRegion: "Presencial",
  accessibilities: [{ resource: "Intérprete de Libras", status: "available" }],
  _count: { applications: 1 },
};

const candidatura = {
  id: "a1",
  status: "pending",
  requiresInterpreter: true,
  candidate: {
    name: "Carlos Henrique",
    email: "carlos@email.com",
    communicationPreference: "Libras",
    candidateProfile: {
      bio: "Operador",
      skills: "Excel",
      experience: "3 anos em linha de montagem",
      education: "Ensino médio",
      videoUrl: "https://youtu.be/libras",
    },
  },
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(window, "alert").mockImplementation(() => {});
  get.mockImplementation(async (url: string) => ({
    data: url === "/jobs/company/me" ? [vagaAtiva] : [candidatura],
  }));
});

function renderPainel() {
  const onLogout = vi.fn();
  render(<PainelEmpresa onLogout={onLogout} />);
  return { onLogout, user: userEvent.setup() };
}

describe("Painel da empresa", () => {
  it("mostra a inicial, o nome e o e-mail da empresa no menu lateral", async () => {
    render(
      <PainelEmpresa
        userName="Loja X"
        userEmail="rh@lojax.com"
        onLogout={vi.fn()}
      />,
    );
    await screen.findByText("Auxiliar Administrativo");

    expect(screen.getByText("L")).toHaveClass("sidebar-avatar");
    expect(screen.getByText("Loja X")).toHaveClass("sidebar-user-name");
    expect(screen.getByText("rh@lojax.com")).toHaveClass("sidebar-user-email");
  });

  it("lista as vagas da empresa com o número de candidatos", async () => {
    renderPainel();

    expect(
      await screen.findByText("Auxiliar Administrativo"),
    ).toBeInTheDocument();
    expect(screen.getByText(/1 candidato\(s\)/)).toBeInTheDocument();
    expect(screen.getByText("Ativa")).toBeInTheDocument();
  });

  it("publica uma vaga com a área de atuação escolhida (RF11/RF14)", async () => {
    post.mockResolvedValue({ data: {} });
    const { user } = renderPainel();
    await screen.findByText("Auxiliar Administrativo");

    await user.click(
      screen.getByRole("button", { name: "Publicar Nova Vaga" }),
    );
    await user.type(screen.getByLabelText("Título"), "Dev Front-end");
    await user.type(screen.getByLabelText("Descrição"), "Vaga remota");
    await user.type(screen.getByLabelText("Requisitos"), "React");
    await user.type(screen.getByLabelText("Localidade"), "Joinville");
    await user.selectOptions(screen.getByLabelText("Regime"), "Remoto");
    await user.selectOptions(
      screen.getByLabelText("Área de atuação"),
      "Tecnologia",
    );
    await user.click(screen.getByRole("button", { name: "Publicar Vaga" }));

    expect(post).toHaveBeenCalledWith("/jobs", {
      title: "Dev Front-end",
      description: "Vaga remota",
      requirements: "React",
      location: "Joinville",
      workRegion: "Remoto",
      category: "Tecnologia",
      accessibilities: [],
    });

    expect(
      await screen.findByRole("heading", { name: "Minhas Vagas" }),
    ).toBeInTheDocument();
  });

  it("avisa quando a API recusa a vaga", async () => {
    post.mockRejectedValue(new Error("Network Error"));
    const { user } = renderPainel();
    await screen.findByText("Auxiliar Administrativo");

    await user.click(
      screen.getByRole("button", { name: "Publicar Nova Vaga" }),
    );
    await user.type(screen.getByLabelText("Título"), "Dev");
    await user.type(screen.getByLabelText("Descrição"), "x");
    await user.type(screen.getByLabelText("Requisitos"), "x");
    await user.type(screen.getByLabelText("Localidade"), "x");
    await user.click(screen.getByRole("button", { name: "Publicar Vaga" }));

    expect(window.alert).toHaveBeenCalledWith("Erro ao publicar vaga.");
  });

  it("mostra os candidatos com o pedido de intérprete e aprova (RF20/RN10)", async () => {
    put.mockResolvedValue({ data: {} });
    const { user } = renderPainel();
    await screen.findByText("Auxiliar Administrativo");

    await user.click(screen.getByRole("button", { name: "Ver Candidatos" }));

    expect(await screen.findByText("Carlos Henrique")).toBeInTheDocument();
    expect(
      screen.getByText(/Necessita de intérprete de Libras/),
    ).toBeInTheDocument();

    expect(screen.getByText("3 anos em linha de montagem")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Vídeo de apresentação em Libras/ }),
    ).toHaveAttribute("href", "https://youtu.be/libras");
    expect(get).toHaveBeenCalledWith("/jobs/j1/candidates");

    await user.click(screen.getByRole("button", { name: "Aprovar" }));
    expect(put).toHaveBeenCalledWith("/applications/a1/status", {
      status: "approved",
    });
  });

  it("encerra uma vaga depois da confirmação (RN08)", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    patch.mockResolvedValue({ data: {} });
    const { user } = renderPainel();
    await screen.findByText("Auxiliar Administrativo");

    await user.click(screen.getByRole("button", { name: "Encerrar" }));

    expect(patch).toHaveBeenCalledWith("/jobs/j1/close");
    expect(await screen.findByText("Encerrada")).toBeInTheDocument();
  });

  it("não encerra a vaga se a empresa cancelar", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const { user } = renderPainel();
    await screen.findByText("Auxiliar Administrativo");

    await user.click(screen.getByRole("button", { name: "Encerrar" }));

    expect(patch).not.toHaveBeenCalled();
  });

  it("sai da conta", async () => {
    const { user, onLogout } = renderPainel();
    await screen.findByText("Auxiliar Administrativo");

    await user.click(screen.getByRole("button", { name: "Sair" }));

    expect(onLogout).toHaveBeenCalled();
  });

  it("publica vaga com recursos de acessibilidade e situação (RF12)", async () => {
    post.mockResolvedValue({ data: {} });
    const { user } = renderPainel();
    await screen.findByText("Auxiliar Administrativo");

    await user.click(
      screen.getByRole("button", { name: "Publicar Nova Vaga" }),
    );
    await user.type(screen.getByLabelText("Título"), "Dev");
    await user.type(screen.getByLabelText("Descrição"), "x");
    await user.type(screen.getByLabelText("Requisitos"), "x");
    await user.type(screen.getByLabelText("Localidade"), "x");
    await user.click(screen.getByLabelText("Intérprete de Libras"));
    await user.click(screen.getByLabelText("Sinalização visual"));
    await user.selectOptions(
      screen.getByLabelText("Situação de Sinalização visual"),
      "in_progress",
    );

    await user.click(screen.getByLabelText("Vídeos com legenda"));
    await user.click(screen.getByLabelText("Vídeos com legenda"));
    await user.click(screen.getByRole("button", { name: "Publicar Vaga" }));

    expect(
      (post.mock.calls[0][1] as { accessibilities: unknown }).accessibilities,
    ).toEqual([
      { resource: "Intérprete de Libras", status: "available" },
      { resource: "Sinalização visual", status: "in_progress" },
    ]);
  });

  it("edita uma vaga com o formulário já preenchido (RF13)", async () => {
    put.mockResolvedValue({ data: {} });
    const { user } = renderPainel();
    await screen.findByText("Auxiliar Administrativo");

    expect(screen.getByText(/Intérprete de Libras/)).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: "Editar a vaga Auxiliar Administrativo",
      }),
    );
    expect(
      screen.getByRole("heading", { name: "Editar Vaga" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Título")).toHaveValue(
      "Auxiliar Administrativo",
    );
    expect(screen.getByLabelText("Área de atuação")).toHaveValue(
      "Administração",
    );
    expect(screen.getByLabelText("Intérprete de Libras")).toBeChecked();

    const titulo = screen.getByLabelText("Título");
    await user.clear(titulo);
    await user.type(titulo, "Assistente Administrativo");
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(put).toHaveBeenCalledWith(
      "/jobs/j1",
      expect.objectContaining({
        title: "Assistente Administrativo",
        accessibilities: [
          { resource: "Intérprete de Libras", status: "available" },
        ],
      }),
    );
    expect(window.alert).toHaveBeenCalledWith("Vaga atualizada com sucesso!");
  });

  it("cancelar a edição volta para a lista sem salvar", async () => {
    const { user } = renderPainel();
    await screen.findByText("Auxiliar Administrativo");

    await user.click(
      screen.getByRole("button", {
        name: "Editar a vaga Auxiliar Administrativo",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Cancelar edição" }));

    expect(put).not.toHaveBeenCalled();
    expect(
      await screen.findByRole("heading", { name: "Minhas Vagas" }),
    ).toBeInTheDocument();
  });
});

describe("PainelEmpresa — menu ☰ do celular", () => {
  it("abre e fecha o menu pelo botão ☰", async () => {
    const { user } = renderPainel();
    await screen.findByText("Auxiliar Administrativo");

    const botao = screen.getByRole("button", { name: "Abrir menu" });
    expect(botao).toHaveAttribute("aria-expanded", "false");

    await user.click(botao);
    expect(botao).toHaveAttribute("aria-expanded", "true");
    expect(botao).toHaveAccessibleName("Fechar menu");
    expect(botao.closest("aside")).toHaveClass("menu-aberto");

    await user.click(botao);
    expect(botao).toHaveAttribute("aria-expanded", "false");
  });

  it("escolher uma opção troca de tela e fecha o menu", async () => {
    const { user } = renderPainel();
    await screen.findByText("Auxiliar Administrativo");
    const botao = screen.getByRole("button", { name: "Abrir menu" });

    await user.click(botao);
    await user.click(
      screen.getByRole("button", { name: "Publicar Nova Vaga" }),
    );
    expect(botao).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.getByRole("heading", { name: "Publicar Nova Vaga" }),
    ).toBeInTheDocument();

    await user.click(botao);
    await user.click(screen.getByRole("button", { name: "Meu Perfil" }));
    expect(botao).toHaveAttribute("aria-expanded", "false");

    await user.click(botao);
    await user.click(screen.getByRole("button", { name: "Minhas Vagas" }));
    expect(botao).toHaveAttribute("aria-expanded", "false");
    expect(
      await screen.findByRole("heading", { name: "Minhas Vagas" }),
    ).toBeInTheDocument();
  });
});
