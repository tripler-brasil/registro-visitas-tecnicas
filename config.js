// Configuração do app. Preencha clientId e tenantId depois de registrar o app no Entra ID (ver README.md).
// Com clientId vazio o app roda em MODO DEMONSTRAÇÃO (dados só no navegador).
window.APP_CONFIG = {
  appName: "Cadastro de Máquinas",
  clientId: "1a476634-931d-4e1d-a646-3045aa5fe599",            // ID do aplicativo (cliente) no Entra ID
  tenantId: "596a1584-d550-46d2-81c8-604438f498be",            // ID do diretório (locatário) TRBrasil
  allowedDomain: "trbrasil.onmicrosoft.com",
  // Link de compartilhamento da pasta raiz no SharePoint (Fichas de Máquinas)
  folderShareUrl: "https://trbrasil.sharepoint.com/:f:/s/home/IgAF3dt9C7-SRZu6zPXmeBEDAcWc47ASvlPv2Vyg7n6bj1w?e=p5QEaR", // v2: Documentos › ADMINISTRATIVO › Engenharia › Cadastro de Máquinas
  lists: { clientes: "FM_Clientes", maquinas: "FM_Maquinas", visitas: "FM_Visitas", analises: "FM_Analises" },
  legacyColetas: "FM_Coletas", // lista da v2, lida só na importação das análises antigas
  photoMaxPx: 1600,
  photoQuality: 0.8,
  maxPhotos: 10
};
