// VERSÃO DE DEMONSTRAÇÃO: sem login Microsoft e sem SharePoint.
// Os dados ficam só no navegador de quem está usando. Não preencha clientId/tenantId aqui.
window.APP_CONFIG = {
  appName: "Cadastro de Máquinas",
  clientId: "",
  tenantId: "",
  allowedDomain: "exemplo.com.br",
  folderShareUrl: "",
  lists: { clientes: "FM_Clientes", maquinas: "FM_Maquinas", visitas: "FM_Visitas", analises: "FM_Analises" },
  legacyColetas: "FM_Coletas", // lista da v2, lida só na importação das análises antigas
  photoMaxPx: 1600,
  photoQuality: 0.8,
  maxPhotos: 10
};
