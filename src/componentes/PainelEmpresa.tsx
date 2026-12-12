import { useState, useEffect } from "react";
import { api } from "../services/api";
import axios from "axios";
import PerfilEmpresa from "./PerfilEmpresa";
import Notificacoes from "./Notificacoes";
import { linkSeguro } from "../utils/linkSeguro";
import AcessibilidadeTags from "./AcessibilidadeTags";
import {
  RECURSOS_ACESSIBILIDADE,
  type RecursoAcessibilidade,
  type StatusRecurso,
} from "../constantes/acessibilidade";

const AREAS = [
  "Administração",
  "Atendimento",
  "Indústria e Produção",
  "Logística",
  "Saúde",
  "Tecnologia",
  "Outros",
];

interface PainelEmpresaProps {
  userName?: string;
  userEmail?: string;
  onLogout: () => void;
  onUpdateName?: (name: string) => void;
}

interface Job {
  id: string;
  title: string;
  description: string;
  requirements: string;
  category: string | null;
  status: string;
  location: string;
  workRegion: string;
  accessibilities?: RecursoAcessibilidade[];
  _count: { applications: number };
}

type RecursosMarcados = Record<string, StatusRecurso>;

interface Application {
  id: string;
  status: "pending" | "approved" | "rejected";
  requiresInterpreter: boolean;
  candidate: {
    name: string;
    email: string;
    communicationPreference: string;
    candidateProfile?: {
      bio: string | null;
      skills: string | null;
      experience: string | null;
      education: string | null;
      videoUrl: string | null;
    } | null;
  };
}

function PainelEmpresa({
  userName = "",
  userEmail = "",
  onLogout,
  onUpdateName,
}: PainelEmpresaProps) {
  const initial = userName.charAt(0).toUpperCase() || "E";
  const [activeTab, setActiveTab] = useState<
    "vagas" | "criar" | "candidatos" | "perfil"
  >("vagas");

  const [menuAberto, setMenuAberto] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [requirements, setRequirements] = useState("");
  const [location, setLocation] = useState("");
  const [workRegion, setWorkRegion] = useState("Presencial");
  const [category, setCategory] = useState(AREAS[0]);
  const [recursos, setRecursos] = useState<RecursosMarcados>({});

  const [editandoId, setEditandoId] = useState<string | null>(null);

  const [jobs, setJobs] = useState<Job[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedJobTitle, setSelectedJobTitle] = useState("");
  const [candidates, setCandidates] = useState<Application[]>([]);
  const [isLoadingCandidates, setIsLoadingCandidates] = useState(false);

  async function carregarVagas() {
    try {
      const response = await api.get("/jobs/company/me");
      setJobs(response.data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (activeTab === "vagas") void carregarVagas();
  }, [activeTab]);

  function limparFormulario() {
    setTitle("");
    setDescription("");
    setRequirements("");
    setLocation("");
    setWorkRegion("Presencial");
    setCategory(AREAS[0]);
    setRecursos({});
    setEditandoId(null);
  }

  function novaVaga() {
    limparFormulario();
    setActiveTab("criar");
  }

  function editarVaga(job: Job) {
    setTitle(job.title);
    setDescription(job.description);
    setRequirements(job.requirements);
    setLocation(job.location);
    setWorkRegion(job.workRegion);
    setCategory(
      job.category && AREAS.includes(job.category) ? job.category : AREAS[0],
    );
    setRecursos(
      Object.fromEntries(
        (job.accessibilities ?? []).map((r) => [
          r.resource,
          r.status as StatusRecurso,
        ]),
      ),
    );
    setEditandoId(job.id);
    setActiveTab("criar");
  }

  function alternarRecurso(recurso: string) {
    setRecursos((atual) => {
      const novo = { ...atual };
      if (novo[recurso]) delete novo[recurso];
      else novo[recurso] = "available";
      return novo;
    });
  }

  const handleSalvarVaga = async (e: React.FormEvent) => {
    e.preventDefault();
    const dados = {
      title,
      description,
      requirements,
      location,
      workRegion,
      category,
      accessibilities: Object.entries(recursos).map(([resource, status]) => ({
        resource,
        status,
      })),
    };
    try {
      if (editandoId) {
        await api.put(`/jobs/${editandoId}`, dados);
        alert("Vaga atualizada com sucesso!");
      } else {
        await api.post("/jobs", dados);
        alert("Vaga publicada com sucesso!");
      }
      limparFormulario();
      setActiveTab("vagas");
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.data?.error)
        alert(error.response.data.error);
      else
        alert(
          editandoId ? "Erro ao atualizar vaga." : "Erro ao publicar vaga.",
        );
    }
  };

  const verCandidatos = async (jobId: string, jobTitle: string) => {
    setSelectedJobTitle(jobTitle);
    setActiveTab("candidatos");
    setIsLoadingCandidates(true);
    try {
      const response = await api.get(`/jobs/${jobId}/candidates`);
      setCandidates(response.data);
    } catch (error) {
      console.error("Erro ao buscar candidatos", error);
    } finally {
      setIsLoadingCandidates(false);
    }
  };

  const alterarStatus = async (
    applicationId: string,
    newStatus: "approved" | "rejected",
  ) => {
    try {
      await api.put(`/applications/${applicationId}/status`, {
        status: newStatus,
      });
      setCandidates((prev) =>
        prev.map((c) =>
          c.id === applicationId ? { ...c, status: newStatus } : c,
        ),
      );
    } catch {
      alert("Erro ao atualizar status.");
    }
  };

  const encerrarVaga = async (jobId: string) => {
    if (
      !window.confirm(
        "Tem certeza que deseja encerrar esta vaga? Ela não aparecerá mais para os candidatos.",
      )
    ) {
      return;
    }

    try {
      await api.patch(`/jobs/${jobId}/close`);

      setJobs((prev) =>
        prev.map((job) =>
          job.id === jobId ? { ...job, status: "closed" } : job,
        ),
      );

      alert("Vaga encerrada com sucesso!");
    } catch {
      alert("Erro ao encerrar a vaga.");
    }
  };

  return (
    <div className="dashboard-layout">
      <aside className={`dashboard-sidebar ${menuAberto ? "menu-aberto" : ""}`}>
        <div className="sidebar-logo">
          <div className="mini-logo">D</div>
          <span className="mini-logo-text">D-Link</span>
          <button
            type="button"
            className="menu-toggle"
            aria-label={menuAberto ? "Fechar menu" : "Abrir menu"}
            aria-expanded={menuAberto}
            onClick={() => setMenuAberto(!menuAberto)}
          >
            ☰
          </button>
        </div>

        <nav className="sidebar-nav">
          <button
            className={`nav-item ${activeTab === "vagas" ? "active" : ""}`}
            onClick={() => {
              setActiveTab("vagas");
              setMenuAberto(false);
            }}
          >
            Minhas Vagas
          </button>
          <button
            className={`nav-item ${activeTab === "criar" ? "active" : ""}`}
            onClick={() => {
              novaVaga();
              setMenuAberto(false);
            }}
          >
            Publicar Nova Vaga
          </button>
          <button
            className={`nav-item ${activeTab === "perfil" ? "active" : ""}`}
            onClick={() => {
              setActiveTab("perfil");
              setMenuAberto(false);
            }}
          >
            Meu Perfil
          </button>
          <Notificacoes />
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-avatar">{initial}</div>
            <div>
              <div className="sidebar-user-name">{userName}</div>
              <div className="sidebar-user-email">{userEmail}</div>
            </div>
          </div>
          <button className="sidebar-logout" onClick={onLogout}>
            Sair
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        {}
        {activeTab === "vagas" && (
          <div>
            <h1>Minhas Vagas</h1>
            <p className="dashboard-subtitle">
              Gerencie as oportunidades que você publicou
            </p>
            {isLoading ? (
              <p>Carregando vagas...</p>
            ) : (
              <div className="jobs-grid">
                {jobs.map((job) => (
                  <div key={job.id} className="job-card">
                    <div className="job-card-header">
                      <span
                        className={`job-tag ${job.status === "active" ? "bg-green" : "bg-gray"}`}
                      >
                        {job.status === "active" ? "Ativa" : "Encerrada"}
                      </span>
                      <h3>{job.title}</h3>
                      <p className="job-company">
                        📍 {job.location} • 💼 {job.workRegion}
                      </p>
                    </div>

                    {}
                    {}
                    <div
                      className="job-footer"
                      style={{
                        marginTop: "16px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                      }}
                    >
                      <AcessibilidadeTags recursos={job.accessibilities} />
                      <span
                        style={{
                          fontSize: "14px",
                          color: "#666",
                          fontWeight: "500",
                        }}
                      >
                        👥 {job._count.applications} candidato(s)
                      </span>

                      {}
                      <div
                        style={{ display: "flex", gap: "8px", width: "100%" }}
                      >
                        <button
                          className="btn-apply"
                          style={{
                            flex: 1,
                            marginTop: 0,
                            padding: "8px",
                            fontSize: "13px",
                            whiteSpace: "nowrap",
                          }}
                          onClick={() => verCandidatos(job.id, job.title)}
                        >
                          Ver Candidatos
                        </button>

                        <button
                          type="button"
                          className="btn-secondary"
                          style={{
                            flex: 1,
                            marginTop: 0,
                            padding: "8px",
                            fontSize: "13px",
                            whiteSpace: "nowrap",
                          }}
                          onClick={() => editarVaga(job)}
                          aria-label={`Editar a vaga ${job.title}`}
                        >
                          Editar
                        </button>

                        {job.status === "active" && (
                          <button
                            className="btn-secondary"
                            style={{
                              flex: 1,
                              marginTop: 0,
                              padding: "8px",
                              fontSize: "13px",
                              color: "#d32f2f",
                              borderColor: "#d32f2f",
                              whiteSpace: "nowrap",
                            }}
                            onClick={() => encerrarVaga(job.id)}
                          >
                            Encerrar
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {}
        {activeTab === "criar" && (
          <div className="perfil-page" style={{ textAlign: "left" }}>
            <h1>{editandoId ? "Editar Vaga" : "Publicar Nova Vaga"}</h1>
            <form onSubmit={handleSalvarVaga} className="perfil-card">
              <div className="field">
                <label htmlFor="vaga-titulo">Título</label>
                <input
                  id="vaga-titulo"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="vaga-descricao">Descrição</label>
                <textarea
                  id="vaga-descricao"
                  className="perfil-textarea"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="vaga-requisitos">Requisitos</label>
                <textarea
                  id="vaga-requisitos"
                  className="perfil-textarea"
                  value={requirements}
                  onChange={(e) => setRequirements(e.target.value)}
                  required
                />
              </div>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="vaga-localidade">Localidade</label>
                  <input
                    id="vaga-localidade"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="vaga-regime">Regime</label>
                  <select
                    id="vaga-regime"
                    value={workRegion}
                    onChange={(e) => setWorkRegion(e.target.value)}
                  >
                    <option>Presencial</option>
                    <option>Híbrido</option>
                    <option>Remoto</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="vaga-area">Área de atuação</label>
                  <select
                    id="vaga-area"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    {AREAS.map((area) => (
                      <option key={area}>{area}</option>
                    ))}
                  </select>
                </div>
              </div>

              {}
              <fieldset className="acess-fieldset">
                <legend>
                  Recursos de acessibilidade para candidatos surdos
                </legend>
                {RECURSOS_ACESSIBILIDADE.map((recurso) => {
                  const id = `recurso-${recurso.replace(/\W+/g, "-")}`;
                  const marcado = Boolean(recursos[recurso]);
                  return (
                    <div key={recurso} className="acess-opcao">
                      <input
                        id={id}
                        type="checkbox"
                        checked={marcado}
                        onChange={() => alternarRecurso(recurso)}
                      />
                      <label htmlFor={id}>{recurso}</label>
                      {marcado && (
                        <select
                          aria-label={`Situação de ${recurso}`}
                          value={recursos[recurso]}
                          onChange={(e) =>
                            setRecursos((atual) => ({
                              ...atual,
                              [recurso]: e.target.value as StatusRecurso,
                            }))
                          }
                        >
                          <option value="available">Disponível</option>
                          <option value="in_progress">Em implantação</option>
                        </select>
                      )}
                    </div>
                  );
                })}
              </fieldset>

              <button
                type="submit"
                className="save-btn"
                style={{ marginTop: "20px" }}
              >
                {editandoId ? "Salvar alterações" : "Publicar Vaga"}
              </button>
              {editandoId && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ marginTop: "10px" }}
                  onClick={() => {
                    limparFormulario();
                    setActiveTab("vagas");
                  }}
                >
                  Cancelar edição
                </button>
              )}
            </form>
          </div>
        )}

        {}
        {activeTab === "candidatos" && (
          <div>
            <button
              className="btn-secondary"
              style={{
                width: "auto",
                marginBottom: "20px",
                padding: "8px 16px",
              }}
              onClick={() => setActiveTab("vagas")}
            >
              ← Voltar para Minhas Vagas
            </button>
            <h1>Candidatos para: {selectedJobTitle}</h1>

            {isLoadingCandidates ? (
              <p>Buscando candidatos...</p>
            ) : candidates.length === 0 ? (
              <p>Nenhum candidato se aplicou a esta vaga ainda.</p>
            ) : (
              <div className="jobs-grid">
                {candidates.map((candidate) => (
                  <div key={candidate.id} className="job-card">
                    <div className="job-card-header">
                      <h3>{candidate.candidate.name}</h3>
                      <p className="job-company">{candidate.candidate.email}</p>
                      <p
                        style={{
                          fontSize: "13px",
                          marginTop: "8px",
                          color: "#666",
                        }}
                      >
                        🗣️ Comunicação:{" "}
                        {candidate.candidate.communicationPreference ||
                          "Não informada"}
                      </p>

                      {}
                      {candidate.candidate.candidateProfile && (
                        <div className="perfil-candidato">
                          {candidate.candidate.candidateProfile.bio && (
                            <p>{candidate.candidate.candidateProfile.bio}</p>
                          )}
                          {candidate.candidate.candidateProfile.skills && (
                            <p>
                              <span className="rotulo">Habilidades:</span>{" "}
                              {candidate.candidate.candidateProfile.skills}
                            </p>
                          )}
                          {candidate.candidate.candidateProfile.experience && (
                            <p>
                              <span className="rotulo">Experiência:</span>{" "}
                              {candidate.candidate.candidateProfile.experience}
                            </p>
                          )}
                          {candidate.candidate.candidateProfile.education && (
                            <p>
                              <span className="rotulo">Formação:</span>{" "}
                              {candidate.candidate.candidateProfile.education}
                            </p>
                          )}
                          {linkSeguro(
                            candidate.candidate.candidateProfile.videoUrl,
                          ) && (
                            <a
                              href={
                                linkSeguro(
                                  candidate.candidate.candidateProfile.videoUrl,
                                )!
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              ▶ Vídeo de apresentação em Libras
                            </a>
                          )}
                        </div>
                      )}

                      {}
                      {candidate.requiresInterpreter && (
                        <div
                          style={{
                            marginTop: "12px",
                            padding: "10px",
                            background: "#fff3e0",
                            borderLeft: "4px solid #ef6c00",
                            borderRadius: "4px",
                          }}
                        >
                          <p
                            style={{
                              fontSize: "13px",
                              color: "#ef6c00",
                              fontWeight: "bold",
                              margin: 0,
                            }}
                          >
                            ⚠️ Necessita de intérprete de Libras
                          </p>
                        </div>
                      )}
                    </div>
                    <div
                      style={{
                        marginTop: "20px",
                        paddingTop: "15px",
                        borderTop: "1px solid #e0e0e0",
                      }}
                    >
                      <p style={{ marginBottom: "10px", fontWeight: "bold" }}>
                        Status:{" "}
                        {candidate.status === "pending"
                          ? "⏳ Em análise"
                          : candidate.status === "approved"
                            ? "✅ Aprovado"
                            : "❌ Rejeitado"}
                      </p>

                      {candidate.status === "pending" && (
                        <div style={{ display: "flex", gap: "10px" }}>
                          <button
                            className="save-btn"
                            style={{ background: "#2e7d32", padding: "10px" }}
                            onClick={() =>
                              alterarStatus(candidate.id, "approved")
                            }
                          >
                            Aprovar
                          </button>
                          <button
                            className="save-btn"
                            style={{ background: "#d32f2f", padding: "10px" }}
                            onClick={() =>
                              alterarStatus(candidate.id, "rejected")
                            }
                          >
                            Rejeitar
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {}
        {activeTab === "perfil" && (
          <PerfilEmpresa onUpdateName={onUpdateName} />
        )}
      </main>
    </div>
  );
}

export default PainelEmpresa;
