sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "transener/ingresos/utils/ModelHelper",
    "sap/ui/core/Fragment",
    "sap/ui/export/Spreadsheet",
    "sap/ui/export/library",
    "sap/ui/model/FilterOperator",
],
    function (Controller, ModelHelper, Fragment, Spreadsheet, exportLibrary, FilterOperator) {
        "use strict";
        const EdmType = exportLibrary.EdmType;
        return Controller.extend("transener.ingresos.controller.Main", {
            onInit: function () {
                const oView = this.getView()
                ModelHelper.getModel(oView, "Empresa").setData({ selectedSociety: "" })

                const oViewModel = new sap.ui.model.json.JSONModel({
                    fechaDesde: null,
                    fechaHasta: null,
                    editable: false
                });
                this.getView().setModel(oViewModel, "viewModel");

                this.loadNemos()
                this.loadSociety()
                this.getVersion()

            },
            getVersion: function () {
                const oComponent = this.getOwnerComponent();



                let jsonModel = sap.ui.getCore().getModel("appCurrentInfo");

                if (!jsonModel) {
                    jsonModel = new sap.ui.model.json.JSONModel();
                    jsonModel.setSizeLimit(9999);

                    const sVersion = oComponent.getManifestEntry("/sap.app/applicationVersion/version");

                    jsonModel.setData({

                        version: sVersion
                    });

                    sap.ui.getCore().setModel(jsonModel, "appCurrentInfo");
                    this.getView().setModel(jsonModel, "appCurrentInfo")
                }


            },
           onEditSavePress: async function () {
  const oVM = this.getView().getModel("viewModel");
  const isEditable = !!oVM.getProperty("/editable");

  // ==== helpers comunes ====
  const asArray = (v) => {
    if (!v) return [];
    if (Array.isArray(v)) return v;
    if (v.results && Array.isArray(v.results)) return v.results;
    return [v];
  };
  const hasObs = (row) => {
    const obs = row?.Observacion ?? row?.Observaciones ?? "";
    return String(obs).trim().length > 0;
  };
  const toDate = (d) => d instanceof Date ? d : (d ? new Date(d) : null);
  const dateStr = (d) => {
    const x = toDate(d);
    if (!x || isNaN(x)) return "";
    // YYYY-MM-DD
    return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`;
  };
  const numStr = (v) => {
    if (v === null || v === undefined || v === "") return "";
    if (typeof v === "number") return Number.isFinite(v) ? v.toFixed(2) : "";
    const s = String(v).trim();
    if (!s) return "";
    // normaliza "1.234,56" -> 1234.56
    const normalized = s.includes(",") && s.includes(".")
      ? s.replace(/\./g, "").replace(",", ".")
      : s.replace(",", ".");
    const n = parseFloat(normalized);
    return isNaN(n) ? s : n.toFixed(2);
  };
  const textStr = (v) => String(v ?? "").trim();
  const moneyOut = (v) => (this._getMoneyString ? this._getMoneyString(v) : v);

  // ==== definición de fuentes (IDs, fingerprint y payload) ====
  const sociedad = ModelHelper.getModel(this.getView(), "Empresa").getProperty("/selectedSociety");
  const Desde = oVM.getProperty("/fechaDesde");
  const Hasta = oVM.getProperty("/fechaHasta");
  const hoy = new Date();

  const sources = [
    {
      name: "IngresosSet",
      model: this.getView().getModel("IngresosEquipos"),
      rootPath: "/",
      entityPath: "/IngresosSet",
      getId: (row) => `${textStr(row.Codigoequipo)}|${textStr(row.Nemo ?? "TRANSENE")}`,
      // campos que consideramos para saber si "cambió"
      fingerprint: (row) => [
        dateStr(row.Fechadesde || hoy),
        dateStr(row.Fechahasta || hoy),
        textStr(row.Observaciones ?? row.Observacion ?? "")
      ].join("|"),
      toPayload: (row) => ({
        Empresa: sociedad,
        Nemo: row.Nemo ?? "TRANSENE",
        Codigoequipo: row.Codigoequipo,
        Fechadesde: toDate(row.Fechadesde) || hoy,
        Fechahasta: toDate(row.Fechahasta) || hoy,
        Observaciones: row.Observaciones ?? row.Observacion ?? ""
      })
    },
    {
      name: "EquiposEspeciales",
      model: this.getView().getModel("EquiposEspeciales"),
      rootPath: "/",
      entityPath: "/EquiposEspecialesSet", // ajustá si tu set tiene otro nombre
      getId: (row) => `${textStr(row.Nemo)}|${textStr(row.Codif)}|${textStr(row.Autom)}`,
      fingerprint: (row) => [
        dateStr(row.FechaDesde || Desde),
        dateStr(row.FechaHasta || Hasta),
        numStr(row.ValorMes),
        numStr(row.Premio),
        textStr(row.Observacion ?? row.Observaciones ?? "")
      ].join("|"),
      toPayload: (row) => ({
        Sociedad: sociedad,
        Nemo: row.Nemo,
        TipoEquipo: row.Codif,
        DescEquipo: row.Autom,
        FechaDesde: toDate(row.FechaDesde) || toDate(Desde),
        FechaHasta: toDate(row.FechaHasta) || toDate(Hasta),
        RemuMensual: moneyOut(row.ValorMes),
        Premio: moneyOut(row.Premio),
        Observaciones: row.Observacion ?? row.Observaciones ?? ""
      })
    },
    {
      name: "spModel",
      model: this.getView().getModel("spModel"),
      rootPath: "/",
      entityPath: "/RemunAdicionalSet",
      getId: (row) => `${textStr(row.Nemo)}|${textStr(row.TipoEquipo)}|${textStr(row.DescEquipo)}`,
      fingerprint: (row) => [
        dateStr(row.FechaDesde || Desde),
        dateStr(row.FechaHasta || Hasta),
        numStr(row.RemuMensual),
        numStr(row.Premio),
        textStr(row.Observacion ?? "")
      ].join("|"),
      toPayload: (row) => ({
        Sociedad: sociedad,
        Nemo: row.Nemo,
        TipoEquipo: row.TipoEquipo,
        DescEquipo: row.DescEquipo,
        FechaDesde: toDate(row.FechaDesde) || toDate(Desde),
        FechaHasta: toDate(row.FechaHasta) || toDate(Hasta),
        RemuMensual: moneyOut(row.RemuMensual),
        Premio: moneyOut(row.Premio),
        Observacion: row.Observacion ?? ""
      })
    }
  ];

  // ====== ENTRAR A EDICIÓN: tomar snapshot y salir ======
  if (!isEditable) {
    oVM.setProperty("/editable", true);

    // creo/lleno snapshot por fuente (mapa id -> fingerprint)
    const snaps = {};
    for (const src of sources) {
      const raw = src.model ? src.model.getProperty(src.rootPath) : null;
      const rows = asArray(raw);
      const map = {};
      rows.forEach((r) => {
        const id = src.getId(r);
        if (!id) return;
        map[id] = src.fingerprint(r);
      });
      snaps[src.name] = map;
    }
    oVM.setProperty("/_snapshots", snaps);

    return;
  }

  // ====== VALIDACIONES ======
  if (this._hasInputErrors && this._hasInputErrors().length) {
    sap.m.MessageBox.warning("Revisá los campos con error antes de guardar.");
    return;
  }

  oVM.setProperty("/busy", true);

  try {
    const oDataModel = this.getOwnerComponent().getModel();
    const prevSnaps = oVM.getProperty("/_snapshots") || {};

    // recolectar payloads solo de filas con Observación **y** cuyo fingerprint cambió
    const allCreates = [];
    for (const src of sources) {
      const raw = src.model ? src.model.getProperty(src.rootPath) : null;
      const rows = asArray(raw).filter(hasObs);

      for (const row of rows) {
        const id = src.getId(row);
        const nowFp = src.fingerprint(row);
        const prevMap = prevSnaps[src.name] || {};
        const prevFp = prevMap[id];

        const changed = prevFp !== nowFp; // <-- solo si cambió guardamos
        if (changed) {
          allCreates.push({ entityPath: src.entityPath, payload: src.toPayload(row), source: src.name, id });
        }
      }
    }

    if (!allCreates.length) {
      sap.m.MessageToast.show("No hay cambios para guardar.");
      oVM.setProperty("/busy", false);
      return;
    }

    // ejecutar creates secuenciales
    const createOne = (item) => new Promise((resolve, reject) => {
      oDataModel.create(item.entityPath, item.payload, {
        success: (data) => resolve({ ok: true, item, data }),
        error: (err) => reject({ ok: false, item, err })
      });
    });

    const results = [];
    for (const item of allCreates) {
      try {
        const r = await createOne(item);
        results.push(r);
      } catch (e) {
        results.push(e);
      }
    }

    const okCount = results.filter(r => r.ok).length;
    const errItems = results.filter(r => !r.ok);

    if (errItems.length === 0) {
      sap.m.MessageToast.show(`Registros guardados: ${okCount}`);
      // actualizo snapshot a estado actual (así futuras comparaciones son correctas)
      const newSnaps = {};
      for (const src of sources) {
        const raw = src.model ? src.model.getProperty(src.rootPath) : null;
        const rows = asArray(raw);
        const map = {};
        rows.forEach((r) => {
          const id = src.getId(r);
          if (!id) return;
          map[id] = src.fingerprint(r);
        });
        newSnaps[src.name] = map;
      }
      oVM.setProperty("/_snapshots", newSnaps);

      // salgo de edición
      oVM.setProperty("/editable", false);
    } else {
      const detalle = errItems.map(r => `• ${r.item.source} (${r.item.id}) -> ${r.item.entityPath}`).join("\n");
      sap.m.MessageBox.warning(
        `Algunos registros no se guardaron (${okCount} OK / ${errItems.length} con error):\n${detalle}`
      );
    }
  } catch (e) {
    sap.m.MessageBox.error("Error inesperado al guardar. Revisá la consola.");
    /* opcional */ console.error(e);
  } finally {
    oVM.setProperty("/busy", false);
  }
},


            loadData: async function () {
                const oView = this.getView();
                const oDataModel = this.getOwnerComponent().getModel();

                const oViewModel = oView.getModel("viewModel");
                const sSociety = ModelHelper.getModel(oView, "Empresa").getProperty("/selectedSociety");
                const sFechaDesde = oViewModel.getProperty("/fechaDesde");
                const sFechaHasta = oViewModel.getProperty("/fechaHasta");

                // Formato fechas para filtro (si tu OData requiere formato ISO)
                const oDateFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({ pattern: "yyyy-MM-ddTHH:mm:ss" });

                const formatDate = (date) => date ? oDateFormat.format(new Date(date)) : null;

                const aFiltersIngresos = [
                    new sap.ui.model.Filter("Empresa", sap.ui.model.FilterOperator.EQ, sSociety)
                ];
                if (sFechaDesde) {
                    aFiltersIngresos.push(new sap.ui.model.Filter("Fechadesde", sap.ui.model.FilterOperator.GE, formatDate(sFechaDesde)));
                }
                if (sFechaHasta) {
                    aFiltersIngresos.push(new sap.ui.model.Filter("Fechahasta", sap.ui.model.FilterOperator.LE, formatDate(sFechaHasta)));
                }

                const aFiltersAutoSP = [
                    new sap.ui.model.Filter("Bukrs", sap.ui.model.FilterOperator.EQ, sSociety)
                ];
                if (sFechaDesde) {
                    aFiltersAutoSP.push(new sap.ui.model.Filter("Fechausodesde", sap.ui.model.FilterOperator.GE, sFechaDesde));
                }
                if (sFechaHasta) {
                    aFiltersAutoSP.push(new sap.ui.model.Filter("Fechausohasta", sap.ui.model.FilterOperator.LE, sFechaHasta));
                }

                const aFiltersEquipAdic = [
                    new sap.ui.model.Filter("Sociedad", sap.ui.model.FilterOperator.EQ, sSociety)
                ];
                if (sFechaDesde) {
                    aFiltersEquipAdic.push(new sap.ui.model.Filter("FechaDesde", sap.ui.model.FilterOperator.GE, sFechaDesde));
                }
                if (sFechaHasta) {
                    aFiltersEquipAdic.push(new sap.ui.model.Filter("FechaHasta", sap.ui.model.FilterOperator.LE, sFechaHasta));
                }

                try {
                    sap.ui.core.BusyIndicator.show();

                    // Promesas para las tres lecturas
                    const pIngresos = new Promise((resolve, reject) => {
                        oDataModel.read("/IngresosSet", {
                            filters: aFiltersIngresos,
                            success: (oData) => resolve(oData.results),
                            error: reject
                        });
                    });

                    const pCuadroTarifAuto = new Promise((resolve, reject) => {
                        oDataModel.read("/CuadroTarifAutoHistSet", {
                            filters: aFiltersAutoSP,
                            success: (oData) => resolve(oData.results),
                            error: reject
                        });
                    });

                    const pCuadroTarifSP = new Promise((resolve, reject) => {
                        oDataModel.read("/RemunAdicionalSet", {
                            filters: aFiltersEquipAdic,
                            success: (oData) => {
                                if (oData.results && oData.results.length > 0) {
                                    resolve(oData.results);
                                } else {
                                    // si no hay datos, devolver arreglo con payload vacío
                                    const payloadAdic = {

                                        Nemo: "",
                                        TipoEquipo: "",
                                        DescEquipo: "",
                                        RemuMensual: "",
                                        Premio: "",
                                        Observacion: ""
                                    };
                                    resolve([payloadAdic]); // lo devolvés como array, igual que results
                                }
                            },
                            error: reject
                        });
                    });


                    // Esperar todas las promesas
                    const [aIngresos, aAuto, aSP] = await Promise.all([pIngresos, pCuadroTarifAuto, pCuadroTarifSP]);
                    let totalRemNeta = []
                    let totalRemNetaAuto = []
                    let totalAdicSp = []
                    let totalSTDT = []
                    let totalTIBA = []

                    if (sSociety === "300") {
                        // Filtramos los que NO sean "TINDBABT"
                        const aIngresosEquipos = aIngresos.filter(o => o.Nemo !== "TINDBABT");

                        // Filtramos los que SÍ sean "TINDBABT"
                        const aIngresosEquiposTIBA = aIngresos.filter(o => o.Nemo === "TINDBABT");
                        ModelHelper.getModel(oView, "IngresosEquipos").setData(aIngresosEquipos);
                        ModelHelper.getModel(oView, "IngresosEquiposTIBA").setData(aIngresosEquiposTIBA);
                        ModelHelper.getModel(oView, "EquiposEspeciales").setData(aAuto);
                        ModelHelper.getModel(oView, "spModel").setData(aSP);

                        totalSTDT = aIngresosEquipos.reduce((sum, item) => sum + parseFloat(item.RemNeta || 0), 0);
                        totalTIBA = aIngresosEquiposTIBA.reduce((sum, item) => sum + parseFloat(item.RemNeta || 0), 0);
                        totalRemNeta = aIngresos.reduce((sum, item) => sum + parseFloat(item.RemNeta || 0), 0);
                        totalRemNetaAuto = aAuto.reduce((sum, item) => sum + parseFloat(item.ValorMes || 0), 0);
                        totalAdicSp = aSP.reduce((sum, item) => sum + parseFloat(item.ValorMes || 0), 0)
                    }


                    if (sSociety === "100") {
                        ModelHelper.getModel(oView, "IngresosEquipos").setData(aIngresos);
                        ModelHelper.getModel(oView, "EquiposEspeciales").setData(aAuto);
                        ModelHelper.getModel(oView, "spModel").setData(aSP);

                        totalRemNeta = aIngresos.reduce((sum, item) => sum + parseFloat(item.RemNeta || 0), 0);
                        totalRemNetaAuto = aAuto.reduce((sum, item) => sum + parseFloat(item.ValorMes || 0), 0);
                        totalAdicSp = aSP.reduce((sum, item) => sum + parseFloat(item.ValorMes || 0), 0)
                    }


                    // Obtener o crear modelo totales
                    let oTotalesModel = oView.getModel("totales");
                    if (!oTotalesModel) {
                        oTotalesModel = new sap.ui.model.json.JSONModel({});
                        oView.setModel(oTotalesModel, "totales");
                    }

                    // Actualizar totales
                    const oTotalesData = oTotalesModel.getData();
                    oTotalesData.remNetaAdicSp = totalAdicSp;
                    oTotalesData.remNeta = totalRemNeta;
                    oTotalesData.remNetaAuto = totalRemNetaAuto;
                    if (sSociety === "100") {
                        oTotalesData.remTotal = totalRemNeta + totalRemNetaAuto + totalAdicSp;
                    } else {
                        oTotalesData.remTotal = totalRemNeta
                    }
                    oTotalesData.remTotalSTDT = totalSTDT;
                    oTotalesData.remTotalTIBA = totalTIBA;

                    oTotalesModel.setData(oTotalesData);

                } catch (error) {
                    sap.m.MessageBox.error("Ocurrió un error al cargar los datos.");
                    console.error(error);
                } finally {
                    sap.ui.core.BusyIndicator.hide();
                }
            },



            loadSociety: async function () {
                const that = this;
                let oBusyDialog = that.crearDialogoBusy();
                that.abrirDialogoBusy(oBusyDialog);

                const bIsLocal = window.location.hostname.includes("applicationstudio.cloud.sap");

                if (bIsLocal) {
                    that.InitSociety();
                    that.cerrarDialogoBusy(oBusyDialog);
                    return;
                }

                let oModelOperaciones = this.getOwnerComponent().getModel("operaciones");

                try {
                    await new Promise((resolve, reject) => {
                        oModelOperaciones.read("/EmpresaUsuarioSet", {
                            success: function (data) {
                                resolve(data);
                                let empresa = data.results[0].Empresa;
                                if (empresa == 999) {
                                    that.InitSociety();
                                } else {
                                    ModelHelper.getModel(that.getView(), "Empresa").setProperty("/selectedSociety", empresa)
                                    that.society = empresa;
                                    that._loadFragmentForSociety()



                                }
                                that.cerrarDialogoBusy(oBusyDialog);
                            },
                            error: function (oError) {
                                reject(oError);
                                that.cerrarDialogoBusy(oBusyDialog);
                            }
                        });
                    });
                } catch (err) {
                    console.log(err);
                    throw err;
                }


            },

            crearDialogoBusy: function () {
                let oDialogoBusy = new sap.m.BusyDialog({
                    title: "Actualizando datos...",
                    text: "Espere un momento por favor",
                    showCancelButton: false
                });
                return oDialogoBusy;
            },
            abrirDialogoBusy: function (data) {
                data.open();
            },
            cerrarDialogoBusy: function (data) {
                data.close();
            },
            InitSociety: function () {
                var oNavigation = performance.getEntriesByType("navigation")[0];
                if (!sessionStorage.getItem("empresa") || (oNavigation && oNavigation.type !== "reload")) {
                    this.dialogSociety = new sap.m.Dialog({
                        type: sap.m.DialogType.Message,
                        title: "Selección de Empresa",
                        escapeHandler: function (oPromise) {
                            oPromise.reject();
                        },
                        content: [
                            new sap.m.VBox({
                                items: [
                                    new sap.m.Label({ text: "Debe seleccionar la empresa:" }),
                                    new sap.m.Select({
                                        selectedKey: "{Society>/Code}",
                                        change: [this.ValidateCombo, this],
                                        items: {
                                            path: "Society>/Empresas",
                                            template: new sap.ui.core.Item({
                                                key: "{Society>Code}",
                                                text: "{Society>Name}"
                                            })
                                        }
                                    })
                                ]
                            })
                        ],
                        buttons: [
                            new sap.m.Button({
                                icon: "sap-icon://save",
                                type: sap.m.ButtonType.Emphasized,
                                text: "Guardar",
                                press: [this.onSelectedSociety, this]
                            })
                        ]
                    });


                    var oModel = new sap.ui.model.json.JSONModel({
                        Code: "",
                        Empresas: [
                            { Code: "", Name: "Elija Uno" },
                            { Code: "100", Name: "TRANSENER S.A." },
                            { Code: "300", Name: "TRANSBA S.A." }
                        ]
                    });

                    this.dialogSociety.setModel(oModel, "Society");
                    this.dialogSociety.open();
                } else {
                    this.society = sessionStorage.getItem("empresa");

                }
            }
            ,
            onSelectedSociety: function () {
                var empresa = this.dialogSociety.getModel("Society").getData().Code;

                if (empresa !== "" && typeof empresa !== "undefined") {

                    ModelHelper.getModel(this.getView(), "Empresa").setProperty("/selectedSociety", empresa);
                    this._loadFragmentForSociety()

                    this.dialogSociety.close();
                } else {
                    //TODO
                    /*MessageBox.alert("Debe seleccionar una de empresa!", {
                        title: "Selección de Empresa"
                    });*/
                }
            },
            ValidateCombo: function (oEvent) {
                var society = this.dialogSociety.getModel("Society").getData().Code;
                //  sessionStorage.setItem("empresa", society);
                if (society !== "") {
                    oEvent.getSource().setValueState("None");
                } else {
                    oEvent.getSource().setValueState("Error");
                }
            },
            _loadFragmentForSociety: function () {
                const sSociety = ModelHelper.getModel(this.getView(), "Empresa").getProperty("/selectedSociety");
                const sFragmentName =
                    sSociety === "100"
                        ? "transener.ingresos.fragments.Transener.FragmentTransener"
                        : sSociety === "300"
                            ? "transener.ingresos.fragments.Transba.FragmentTransba"
                            : null;

                if (!sFragmentName) return;

                // id único y prefijado por el View (evita colisiones de ids internos del fragment)
                this._socFragId = this.createId("SocietyFrag_" + sSociety);

                const oContainer = this.byId("fragmentContainer");
                oContainer.destroyItems(); // mejor que removeAllItems para no dejar instancias vivas

                Fragment.load({
                    id: this._socFragId,     // << IMPORTANTE
                    name: sFragmentName,
                    type: "XML",
                    controller: this
                }).then((oFragment) => {
                    oContainer.addItem(oFragment);
                });
            },

            onExportIngresosEquiposTIBA: function () {
                const oModel = ModelHelper.getModel(this.getView(), "IngresosEquiposTIBA");
                const aData = oModel.getProperty("/");

                if (!Array.isArray(aData) || aData.length === 0) {
                    sap.m.MessageToast.show("No hay datos para exportar.");
                    return;
                }

                // 🔹 Preprocesar datos para quitar ceros iniciales en Tension
                const aExportData = aData.map(item => ({
                    ...item,
                    Tension: item.Tension ? String(item.Tension).replace(/^0+/, "") : "",
                    CtaPremio: "6110104"
                }));
                const aColumns = [
                    { label: "NEMO", property: "Nemo", type: "string" },
                    { label: "Tipo de Equipo", property: "Tipoequipo", type: "string" },
                    { label: "Equipo", property: "Codigoequipo", type: "string" },
                    { label: "BDE", property: "Bde", type: "string" },
                    { label: "ID PAGOTRAN", property: "IdPagotran", type: "string" },
                    { label: "Descripción Equipo", property: "Descripcion", type: "string" },
                    { label: "Conceptos", property: "Conceptos", type: "string" },
                    { label: "Magnitud", property: "Magnitud", type: "string" },
                    { label: "Tensión", property: "Tension", type: "string" },
                    { label: "Región", property: "Region", type: "string" },
                    { label: "Valor Cuadro Tarifario", property: "ValorCf", type: "number" },
                    { label: "Tiempo de Disp.", property: "TiempoDisp", type: "number" },
                    { label: "Tiempo de Indis.", property: "TiempoIndisp", type: "number" },
                    { label: "Remuneración Bruta", property: "RemBruta", type: "number" },
                    { label: "Remuneración Neta", property: "RemNeta", type: "number" },
                    { label: "Pérdida de Remuneración", property: "Perdida", type: "number" },
                    { label: "Premio", property: "Premio", type: "number" },
                    { label: "Cebe", property: "Cebe", type: "number" },
                    { label: "Cuenta Ing. Bruto", property: "CtaIngBruto", type: "number" },
                    { label: "Cuenta Perd. Remu.", property: "CtaPerdRem", type: "number" },
                    { label: "Cuenta Premio", property: "CtaPremio", type: "number" },
                    { label: "Observaciones", property: "Observaciones", type: "string" }

                ];

                const oSpreadsheet = new sap.ui.export.Spreadsheet({
                    workbook: {
                        columns: aColumns
                    },
                    dataSource: aExportData,
                    fileName: "IngresosPorEquipoTIBA.xlsx",
                    worker: false
                });

                oSpreadsheet.build().finally(() => oSpreadsheet.destroy());
            },
            onExportIngresosEquipos: function () {
                const oModel = ModelHelper.getModel(this.getView(), "IngresosEquipos");
                const aData = oModel.getProperty("/");

                if (!Array.isArray(aData) || aData.length === 0) {
                    sap.m.MessageToast.show("No hay datos para exportar.");
                    return;
                }

                // 🔹 Preprocesar datos para quitar ceros iniciales en Tension
                const aExportData = aData.map(item => ({
                    ...item,
                    Tension: item.Tension ? String(item.Tension).replace(/^0+/, "") : "",
                    CtaPremio: "6110104"
                }));

                const aColumns = [
                    { label: "NEMO", property: "Nemo", type: "string" },
                    { label: "Tipo de Equipo", property: "Tipoequipo", type: "string" },
                    { label: "Equipo", property: "Codigoequipo", type: "string" },
                    { label: "BDE", property: "Bde", type: "string" },
                    { label: "ID PAGOTRAN", property: "IdPagotran", type: "string" },
                    { label: "Descripción Equipo", property: "Descripcion", type: "string" },
                    { label: "Conceptos", property: "Conceptos", type: "string" },
                    { label: "Magnitud", property: "Magnitud", type: "string" },
                    { label: "Tensión", property: "Tension", type: "string" }, // ya viene limpio
                    { label: "Región", property: "Region", type: "string" },
                    { label: "Valor Cuadro Tarifario", property: "ValorCf", type: "number" },
                    { label: "Tiempo de Disp.", property: "TiempoDisp", type: "number" },
                    { label: "Tiempo de Indis.", property: "TiempoIndisp", type: "number" },
                    { label: "Remuneración Bruta", property: "RemBruta", type: "number" },
                    { label: "Remuneración Neta", property: "RemNeta", type: "number" },
                    { label: "Pérdida de Remuneración", property: "Perdida", type: "number" },
                    { label: "Premio", property: "Premio", type: "number" },
                    { label: "Cebe", property: "Cebe", type: "number" },
                    { label: "Cuenta Ing. Bruto", property: "CtaIngBruto", type: "number" },
                    { label: "Cuenta Perd. Remu.", property: "CtaPerdRem", type: "number" },
                    { label: "Cuenta Premio", property: "CtaPremio", type: "number" },
                    { label: "Observaciones", property: "Observaciones", type: "string" }
                ];

                const oSpreadsheet = new sap.ui.export.Spreadsheet({
                    workbook: { columns: aColumns },
                    dataSource: aExportData,   // 🔹 usar los datos preprocesados
                    fileName: "IngresosPorEquipo.xlsx",
                    worker: false
                });

                oSpreadsheet.build().finally(() => oSpreadsheet.destroy());
            }
            ,
            onExportEquiposEspeciales: function () {
                const oModel = ModelHelper.getModel(this.getView(), "EquiposEspeciales");
                const aData = oModel.getProperty("/");

                if (!Array.isArray(aData) || aData.length === 0) {
                    sap.m.MessageToast.show("No hay datos para exportar.");
                    return;
                }

                const aColumns = [
                    { label: "NEMO", property: "Nemo", type: "string" },
                    { label: "Tipo de Equipo", property: "Codif", type: "string" },
                    { label: "Descripción Equipo", property: "Autom", type: "string" },
                    { label: "Remuneración Mensual", property: "ValorMes", type: "number" },
                    { label: "Premios", property: "Premio", type: "number" },
                    { label: "Observaciones", property: "Observaciones", type: "string" }

                ];

                const oSpreadsheet = new sap.ui.export.Spreadsheet({
                    workbook: {
                        columns: aColumns
                    },
                    dataSource: aData,
                    fileName: "EquiposEspeciales.xlsx",
                    worker: false
                });

                oSpreadsheet.build().finally(() => oSpreadsheet.destroy());
            },
                onExportEquiposEspecialesAdic: function () {
                const oModel = ModelHelper.getModel(this.getView(), "spModel");
                const aData = oModel.getProperty("/");

                if (!Array.isArray(aData) || aData.length === 0) {
                    sap.m.MessageToast.show("No hay datos para exportar.");
                    return;
                }

                const aColumns = [
                    { label: "NEMO", property: "Nemo", type: "string" },
                    { label: "Tipo de Equipo", property: "TipoEquipo", type: "string" },
                    { label: "Descripción Equipo", property: "DescEquipo", type: "string" },
                    { label: "Remuneración Mensual", property: "RemuMensual", type: "number" },
                    { label: "Premios", property: "Premio", type: "number" },
                    { label: "Observaciones", property: "Observacion", type: "string" }

                ];

                const oSpreadsheet = new sap.ui.export.Spreadsheet({
                    workbook: {
                        columns: aColumns
                    },
                    dataSource: aData,
                    fileName: "EquiposEspecialesAdic.xlsx",
                    worker: false
                });

                oSpreadsheet.build().finally(() => oSpreadsheet.destroy());
            },

            calcularPremios: function (oEvent) {
                const oView = this.getView();
                const sRaw = oEvent.getSource().getValue();

                // Normaliza "1.234.567,89" -> 1234567.89
                const toNumber = (v) => {
                    if (v == null) return 0;
                    if (typeof v === "number") return isNaN(v) ? 0 : v;
                    const s = String(v).trim();
                    if (!s) return 0;
                    const n = parseFloat(s.replace(/\./g, "").replace(",", "."));
                    return isNaN(n) ? 0 : n;
                };

                const premioTotal = toNumber(sRaw);
                if (!premioTotal) {
                    sap.m.MessageToast.show("El monto del premio no es válido.");
                    return;
                }

                // Modelos
                const mIng = ModelHelper.getModel(oView, "IngresosEquipos");
                const mTiba = ModelHelper.getModel(oView, "IngresosEquiposTIBA");
                const mEsp = ModelHelper.getModel(oView, "EquiposEspeciales");
                const mAdicEsp = ModelHelper.getModel(oView, "spModel");

                const aIng = Array.isArray(mIng?.getData?.()) ? mIng.getData() : (mIng?.getProperty?.("/")?.results || []);
                const aTiba = Array.isArray(mTiba?.getData?.()) ? mTiba.getData() : (mTiba?.getProperty?.("/")?.results || []);
                const aEsp = Array.isArray(mEsp?.getData?.()) ? mEsp.getData() : (mEsp?.getProperty?.("/")?.results || []);
                const aAdicEsp = Array.isArray(mAdicEsp?.getData?.()) ? mAdicEsp.getData() : (mAdicEsp?.getProperty?.("/")?.results || []);

                // === Base sólo con CheckPremio === true ===
                const baseIng = aIng.filter(it => it.CalculoPremio === 'X').reduce((acc, it) => acc + toNumber(it.RemNeta), 0);
                const baseTiba = aTiba.filter(it => it.CalculoPremio === 'X').reduce((acc, it) => acc + toNumber(it.RemNeta), 0);
                const baseEsp = aEsp.reduce((acc, it) => acc + toNumber(it.ValorMes), 0);
                const baseAdicEsp = aAdicEsp.reduce((acc, it) => acc + toNumber(it.RemuMensual), 0);

                const totalRem = baseIng + baseTiba + baseEsp + baseAdicEsp;

                if (totalRem <= 0) {
                    sap.m.MessageToast.show("No hay ítems seleccionados con CheckPremio para distribuir.");
                    return;
                }

                const asignarPremio = (arr, getBase) => {
                    arr.forEach(it => {
                        const calculo = it?.CalculoPremio ?? '';
                        if (calculo === '' || calculo === 'X') {
                            const base = toNumber(getBase(it));
                            const porcentaje = base / totalRem;
                            const valor = porcentaje * premioTotal;
                            it.Premio = Number(valor.toFixed(5)); // número con 5 decimales
                        } else {
                            // Si CalculoPremio no es '' ni 'X', asignar 0
                            it.Premio = 0;
                        }
                    });
                };


                asignarPremio(aIng, it => it.RemNeta);
                asignarPremio(aTiba, it => it.RemNeta);
                asignarPremio(aEsp, it => it.ValorMes);
                asignarPremio(aAdicEsp, it => it.RemuMensual);

                // Refrescar
                mIng?.refresh(true);
                mTiba?.refresh(true);
                mEsp?.refresh(true);
                mAdicEsp?.refresh(true);
            }
            ,
            removeLeadingZeros: function (sValue) {
                if (typeof sValue !== "string" || !sValue.trim()) {
                    return "";
                }


                var result = sValue.replace(/^0+/, "");
                if (result === "") {
                    return "";
                }


                var num = Number(result);
                if (isNaN(num)) {
                    return result;
                }


                return num.toLocaleString("de-DE", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                });
            },
            removeTensionZeros: function (sValue) {
                if (typeof sValue !== "string" || !sValue.trim()) {
                    return "";
                }

                // Quita los ceros al inicio
                return sValue.replace(/^0+/, "");
            },

            formatCurrency: function (sValue) {
                if (sValue === null || sValue === undefined || sValue === "") return "";


                const raw = String(sValue).trim();
                const sign = raw.startsWith("-") ? "-" : (raw.startsWith("+") ? "" : "");
                let num = raw.replace(/^[-+]/, "").replace(/\s+/g, "");


                const lastDot = num.lastIndexOf(".");
                const lastComma = num.lastIndexOf(",");
                let decSep = null;
                if (lastDot !== -1 || lastComma !== -1) {
                    decSep = (lastDot > lastComma) ? "." : ",";
                }

                let intPart = "";
                let fracPart = "";

                if (decSep) {
                    const i = num.lastIndexOf(decSep);

                    intPart = num.slice(0, i).replace(/[.,\s]/g, "");

                    fracPart = num.slice(i + 1).replace(/[^\d]/g, "");
                } else {

                    intPart = num.replace(/[.,\s]/g, "");
                }

                if (intPart === "") intPart = "0";
                if (!/^\d+$/.test(intPart) || (fracPart && !/^\d+$/.test(fracPart))) return "";


                intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");


                return sign + intPart + (fracPart ? "," + fracPart : "");
            },
            _getMoneyString: function (v) {
                // normaliza número desde string o number -> number JS
                const toNumber = (x) => {
                    if (typeof x === "number") return isNaN(x) ? 0 : x;
                    if (x == null) return 0;
                    const s = String(x).trim();
                    if (!s) return 0;
                    // "1.234,56" -> 1234.56
                    const n = parseFloat(s.replace(/\./g, "").replace(",", "."));
                    return isNaN(n) ? 0 : n;
                };

                const n = toNumber(v);

                // si NO querés miles (=> "1234,00")
                const fmt = sap.ui.core.format.NumberFormat.getFloatInstance({
                    groupingEnabled: false,      // ← sin puntos de miles
                    minFractionDigits: 2,
                    maxFractionDigits: 2,
                    decimalSeparator: "."
                });

                return fmt.format(n);
            },

            onGenerarAsiento: function () {
                this.onGenerarAsientoIngresos()
                this.onGenerarAsientoPerdidas()
                this.onGenerarAsientoPremio()
            },
            onGenerarAsientoIngresos: function () {
                const oView = this.getView();

                // ===== helpers =====
                const toNumber = (v) => {
                    if (v == null) return 0;
                    if (typeof v === "number") return isNaN(v) ? 0 : v;
                    const s = String(v).trim();
                    if (!s) return 0;
                    const out = (s.includes(",") && s.includes(".")) ? s.replace(/\./g, "").replace(",", ".") : s.replace(",", ".");
                    const n = parseFloat(out);
                    return isNaN(n) ? 0 : n;
                };
                const formatDMY = (d) => `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
                const monthFromISO = (s) => s ? s.split("-")[1] : "";
                const pad2 = (n) => (n < 10 ? "0" + n : "" + n);

                // ===== datos de origen =====
                const sociedad = ModelHelper.getModel(oView, "Empresa").getProperty("/selectedSociety");
                const fecha = ModelHelper.getModel(oView, "viewModel").getProperty("/fechaDesde");
                let aData = []
                if (sociedad === "300") {
                    const aTiba = ModelHelper.getModel(oView, "IngresosEquipos").getData() || [];
                    const aIngresos = ModelHelper.getModel(oView, "IngresosEquiposTIBA").getData() || [];
                    aData = [...aTiba, ...aIngresos];

                } else {
                    aData = ModelHelper.getModel(oView, "IngresosEquipos").getData() || [];
                }
                if (!aData.length) {
                    sap.m.MessageToast.show("No hay datos para exportar.");
                    return;
                }

                const hoy = new Date();
                const BLDAT = formatDMY(hoy);  // ej. "16.09.2025"
                const BUDAT = formatDMY(hoy);
                const MONAT = monthFromISO(hoy.toISOString().slice(0, 10));

                // Filtrar solo los que cumplen condiciones
                const aValidItems = aData.filter(item => {
                    const debe = toNumber(item.RemBruta);
                    return (debe > 0 && !!item.Cebe);
                });

                if (!aValidItems.length) {
                    sap.m.MessageToast.show("No hay ítems válidos con Cebe y RemNeta > 0.");
                    return;
                }

                // Calcular haber como suma de los Debe
                const totalRem = aValidItems.reduce((sum, item) => sum + toNumber(item.RemBruta), 0);

                // ===== CABECERA =====
                const headerBlock = [
                    ["BUKRS", "BLART", "BLDAT", "BUDAT", "MONAT", "BKTXT", "WAERS", "LDGRP", "KURSF_EXT", "WWERT", "XBLNR", "PARGB_HDR", "XMWST"],
                    ["*Sociedad (4)", "*Tipo de asiento contable (2)", "*Fecha de registro diario", "*Fecha de contabilización", "Mes contable (2)",
                        "Texto de cabecera del documento (25)", "*Moneda de transacción (5)", "Grupo ledgers (4)", "Tipo de cambio (12)",
                        "Fecha de conversión de moneda", "Número de documento de referencia (16)", "División del interlocutor (4)", "¿Calcular impuesto automáticamente? (1)"],
                    [sociedad, "", BLDAT, BUDAT, MONAT, "ProvIngresosTotal" + MONAT + "2025", "ARS", "0L", "", "", "PROV INGRESOS", "", ""]
                ];

                // ===== DETALLE =====
                const detailBlock = [
                    ["BUKRS", "HKONT", "SGTXT", "WRSOL", "WRHAB", "DMBTR", "DMBE2", "MWSKZ", "TXJCD", "KOSTL", "PRCTR", "AUFNR",
                        "PS_POSID", "VALUT", "HBKID", "HKTID", "ZUONR", "VBUND", "SEGMENT", "NPLNR", "VORNR"],
                    ["Sociedad (4)", "Cuenta de mayor (10)", "Texto posición (50)", "Cargo (Debe)", "Haber", "Importe en moneda de sociedad",
                        "Importe en segunda moneda local (ML2)", "Indicador de IVA (2)", "Domicilio fiscal (15)", "Centro de coste (10)", "Centro de beneficio (10)",
                        "Número de orden (12)", "Elemento PEP (24)", "Fecha valor", "Banco propio (5)", "Cuenta banco propio (5)", "Número de asignación (18)",
                        "Sociedad asociada (6)", "Segmento (10)", "Grafo (12)", "Nº Operación (4)"],
                    // Haber total
                    [sociedad, "", "Prevision Ingresos Brutos total", "", totalRem,
                        "", "", "CX", "", "", "", "", "", "", "", "", "", "", "", "", ""]
                ];

                // Debe por cada item válido
                aValidItems.forEach((item) => {
                    const debe = toNumber(item.RemBruta);
                    const hkont = item.CtaIngBruto || "";
                    const sgtxt = ("Ingresos Brutos Equipo " + (item.Codigoequipo || "")).substring(0, 50);

                    detailBlock.push([
                        sociedad, hkont, sgtxt, debe, "",
                        "", "", "CX", "", "", item.Cebe || "", "",
                        "", "", "", "", "", "", "", "", "", ""
                    ]);
                });

                // ===== XLSX =====
                const wb = XLSX.utils.book_new();
                const ws = XLSX.utils.aoa_to_sheet([[]]); // hoja vacía

                // Pegar bloques con offset
                XLSX.utils.sheet_add_aoa(ws, headerBlock, { origin: { r: 7, c: 1 } });
                XLSX.utils.sheet_add_aoa(ws, detailBlock, { origin: { r: 13, c: 1 } });

                // Definir anchos
                ws["!cols"] = Array(22).fill({ wch: 16 });

                XLSX.utils.book_append_sheet(wb, ws, "Data");
                const nombre = `Asiento_Previsional_IngBruto_${hoy.getFullYear()}${pad2(hoy.getMonth() + 1)}.xlsx`;
                XLSX.writeFile(wb, nombre);

                sap.m.MessageToast.show("Exportacion Asiento Ingresos Brutos generado");
            },
            onGenerarAsientoPerdidas: function () {
                const oView = this.getView();

                // ===== helpers =====
                const toNumber = (v) => {
                    if (v == null) return 0;
                    if (typeof v === "number") return isNaN(v) ? 0 : v;
                    const s = String(v).trim();
                    if (!s) return 0;
                    const out = (s.includes(",") && s.includes(".")) ? s.replace(/\./g, "").replace(",", ".") : s.replace(",", ".");
                    const n = parseFloat(out);
                    return isNaN(n) ? 0 : n;
                };
                const formatDMY = (d) => `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
                const monthFromISO = (s) => s ? s.split("-")[1] : "";
                const pad2 = (n) => (n < 10 ? "0" + n : "" + n);

                // ===== datos de origen =====
                const sociedad = ModelHelper.getModel(oView, "Empresa").getProperty("/selectedSociety");
                const fecha = ModelHelper.getModel(oView, "viewModel").getProperty("/fechaDesde");
                let aData = []
                if (sociedad === "300") {
                    const aTiba = ModelHelper.getModel(oView, "IngresosEquipos").getData() || [];
                    const aIngresos = ModelHelper.getModel(oView, "IngresosEquiposTIBA").getData() || [];
                    aData = [...aTiba, ...aIngresos];

                } else {
                    aData = ModelHelper.getModel(oView, "IngresosEquipos").getData() || [];
                }
                if (!aData.length) {
                    sap.m.MessageToast.show("No hay datos para exportar.");
                    return;
                }

                if (!aData.length) {
                    sap.m.MessageToast.show("No hay datos para exportar.");
                    return;
                }

                const hoy = new Date();
                const BLDAT = formatDMY(hoy);  // ej. "16.09.2025"
                const BUDAT = formatDMY(hoy);
                const MONAT = monthFromISO(hoy.toISOString().slice(0, 10));

                // Filtrar solo los que cumplen condiciones
                const aValidItems = aData.filter(item => {
                    const debe = toNumber(item.Perdida);
                    return (debe > 0 && !!item.Cebe);
                });

                if (!aValidItems.length) {
                    sap.m.MessageToast.show("No hay datos para calcular Perdidas.");
                    return;
                }

                // Calcular haber como suma de los Debe
                const totalRem = aValidItems.reduce((sum, item) => sum + toNumber(item.Perdida), 0);

                // ===== CABECERA =====
                const headerBlock = [
                    ["BUKRS", "BLART", "BLDAT", "BUDAT", "MONAT", "BKTXT", "WAERS", "LDGRP", "KURSF_EXT", "WWERT", "XBLNR", "PARGB_HDR", "XMWST"],
                    ["*Sociedad (4)", "*Tipo de asiento contable (2)", "*Fecha de registro diario", "*Fecha de contabilización", "Mes contable (2)",
                        "Texto de cabecera del documento (25)", "*Moneda de transacción (5)", "Grupo ledgers (4)", "Tipo de cambio (12)",
                        "Fecha de conversión de moneda", "Número de documento de referencia (16)", "División del interlocutor (4)", "¿Calcular impuesto automáticamente? (1)"],
                    [sociedad, "", BLDAT, BUDAT, MONAT, "ProvIngresosTotal" + MONAT + "2025", "ARS", "0L", "", "", "PROV INGRESOS", "", ""]
                ];

                // ===== DETALLE =====
                const detailBlock = [
                    ["BUKRS", "HKONT", "SGTXT", "WRSOL", "WRHAB", "DMBTR", "DMBE2", "MWSKZ", "TXJCD", "KOSTL", "PRCTR", "AUFNR",
                        "PS_POSID", "VALUT", "HBKID", "HKTID", "ZUONR", "VBUND", "SEGMENT", "NPLNR", "VORNR"],
                    ["Sociedad (4)", "Cuenta de mayor (10)", "Texto posición (50)", "Cargo (Debe)", "Haber", "Importe en moneda de sociedad",
                        "Importe en segunda moneda local (ML2)", "Indicador de IVA (2)", "Domicilio fiscal (15)", "Centro de coste (10)", "Centro de beneficio (10)",
                        "Número de orden (12)", "Elemento PEP (24)", "Fecha valor", "Banco propio (5)", "Cuenta banco propio (5)", "Número de asignación (18)",
                        "Sociedad asociada (6)", "Segmento (10)", "Grafo (12)", "Nº Operación (4)"],
                    // Haber total
                    [sociedad, "", "Provision Perdida de Remuneracion", "", totalRem,
                        "", "", "CX", "", "", "", "", "", "", "", "", "", "", "", "", ""]
                ];

                // Debe por cada item válido
                aValidItems.forEach((item) => {
                    const debe = toNumber(item.Perdida);
                    const hkont = item.CtaPerdRem || "";
                    const sgtxt = ("Perdida de Remunerácion Equipo " + (item.Codigoequipo || "")).substring(0, 50);

                    detailBlock.push([
                        sociedad, hkont, sgtxt, debe, "",
                        "", "", "CX", "", "", item.Cebe || "", "",
                        "", "", "", "", "", "", "", "", "", ""
                    ]);
                });

                // ===== XLSX =====
                const wb = XLSX.utils.book_new();
                const ws = XLSX.utils.aoa_to_sheet([[]]); // hoja vacía

                // Pegar bloques con offset
                XLSX.utils.sheet_add_aoa(ws, headerBlock, { origin: { r: 7, c: 1 } });
                XLSX.utils.sheet_add_aoa(ws, detailBlock, { origin: { r: 13, c: 1 } });

                // Definir anchos
                ws["!cols"] = Array(22).fill({ wch: 16 });

                XLSX.utils.book_append_sheet(wb, ws, "Data");
                const nombre = `Asiento_Previsional_Perdida_${hoy.getFullYear()}${pad2(hoy.getMonth() + 1)}.xlsx`;
                XLSX.writeFile(wb, nombre);

                sap.m.MessageToast.show("Exportacion Asiento Perdidas generado");
            },
            onGenerarAsientoPremio: function () {
                const oView = this.getView();

                // ===== helpers =====
                const toNumber = (v) => {
                    if (v == null) return 0;
                    if (typeof v === "number") return isNaN(v) ? 0 : v;
                    const s = String(v).trim();
                    if (!s) return 0;
                    const out = (s.includes(",") && s.includes(".")) ? s.replace(/\./g, "").replace(",", ".") : s.replace(",", ".");
                    const n = parseFloat(out);
                    return isNaN(n) ? 0 : n;
                };
                const formatDMY = (d) => `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
                const monthFromISO = (s) => s ? s.split("-")[1] : "";
                const pad2 = (n) => (n < 10 ? "0" + n : "" + n);

                // ===== datos de origen =====
                const sociedad = ModelHelper.getModel(oView, "Empresa").getProperty("/selectedSociety");
                const fecha = ModelHelper.getModel(oView, "viewModel").getProperty("/fechaDesde");
                let aData = []
                if (sociedad === "300") {
                    const aTiba = ModelHelper.getModel(oView, "IngresosEquipos").getData() || [];
                    const aIngresos = ModelHelper.getModel(oView, "IngresosEquiposTIBA").getData() || [];
                    aData = [...aTiba, ...aIngresos];

                } else {
                    aData = ModelHelper.getModel(oView, "IngresosEquipos").getData() || [];
                }
                if (!aData.length) {
                    sap.m.MessageToast.show("No hay datos para exportar.");
                    return;
                }


                const hoy = new Date();
                const BLDAT = formatDMY(hoy);  // ej. "16.09.2025"
                const BUDAT = formatDMY(hoy);
                const MONAT = monthFromISO(hoy.toISOString().slice(0, 10));

                // Filtrar solo los que cumplen condiciones
                const aValidItems = aData.filter(item => {
                    const debe = toNumber(item.Premio);
                    return (debe > 0 && !!item.Cebe);
                });

                if (!aValidItems.length) {
                    sap.m.MessageToast.show("No hay datos para calcular Premios.");
                    return;
                }

                // Calcular haber como suma de los Debe
                const totalRem = aValidItems.reduce((sum, item) => sum + toNumber(item.Premio), 0);

                // ===== CABECERA =====
                const headerBlock = [
                    ["BUKRS", "BLART", "BLDAT", "BUDAT", "MONAT", "BKTXT", "WAERS", "LDGRP", "KURSF_EXT", "WWERT", "XBLNR", "PARGB_HDR", "XMWST"],
                    ["*Sociedad (4)", "*Tipo de asiento contable (2)", "*Fecha de registro diario", "*Fecha de contabilización", "Mes contable (2)",
                        "Texto de cabecera del documento (25)", "*Moneda de transacción (5)", "Grupo ledgers (4)", "Tipo de cambio (12)",
                        "Fecha de conversión de moneda", "Número de documento de referencia (16)", "División del interlocutor (4)", "¿Calcular impuesto automáticamente? (1)"],
                    [sociedad, "", BLDAT, BUDAT, MONAT, "ProvIngresosTotal" + MONAT + "2025", "ARS", "0L", "", "", "PROV INGRESOS", "", ""]
                ];

                // ===== DETALLE =====
                const detailBlock = [
                    ["BUKRS", "HKONT", "SGTXT", "WRSOL", "WRHAB", "DMBTR", "DMBE2", "MWSKZ", "TXJCD", "KOSTL", "PRCTR", "AUFNR",
                        "PS_POSID", "VALUT", "HBKID", "HKTID", "ZUONR", "VBUND", "SEGMENT", "NPLNR", "VORNR"],
                    ["Sociedad (4)", "Cuenta de mayor (10)", "Texto posición (50)", "Cargo (Debe)", "Haber", "Importe en moneda de sociedad",
                        "Importe en segunda moneda local (ML2)", "Indicador de IVA (2)", "Domicilio fiscal (15)", "Centro de coste (10)", "Centro de beneficio (10)",
                        "Número de orden (12)", "Elemento PEP (24)", "Fecha valor", "Banco propio (5)", "Cuenta banco propio (5)", "Número de asignación (18)",
                        "Sociedad asociada (6)", "Segmento (10)", "Grafo (12)", "Nº Operación (4)"],
                    // Haber total
                    [sociedad, "", "Provision Premios", "", totalRem,
                        "", "", "CX", "", "", "", "", "", "", "", "", "", "", "", "", ""]
                ];

                // Debe por cada item válido
                aValidItems.forEach((item) => {
                    const debe = toNumber(item.Premio);
                    const hkont = item.CtaPremio || "6110104";
                    const sgtxt = ("Premio Equipo " + (item.Codigoequipo || "")).substring(0, 50);

                    detailBlock.push([
                        sociedad, hkont, sgtxt, debe, "",
                        "", "", "CX", "", "", item.Cebe || "", "",
                        "", "", "", "", "", "", "", "", "", ""
                    ]);
                });

                // ===== XLSX =====
                const wb = XLSX.utils.book_new();
                const ws = XLSX.utils.aoa_to_sheet([[]]); // hoja vacía

                // Pegar bloques con offset
                XLSX.utils.sheet_add_aoa(ws, headerBlock, { origin: { r: 7, c: 1 } });
                XLSX.utils.sheet_add_aoa(ws, detailBlock, { origin: { r: 13, c: 1 } });

                // Definir anchos
                ws["!cols"] = Array(22).fill({ wch: 16 });

                XLSX.utils.book_append_sheet(wb, ws, "Data");
                const nombre = `Asiento_Previsional_Premio_${hoy.getFullYear()}${pad2(hoy.getMonth() + 1)}.xlsx`;
                XLSX.writeFile(wb, nombre);

                sap.m.MessageToast.show("Exportacion Asiento Premios generado");
            },
            onOpenFilterDialog: function () {
                if (!this._oFilterDialog) {
                    this._oFilterDialog = sap.ui.xmlfragment(
                        this.getView().getId(),
                        "transener.ingresos.fragments.FilterDialog",
                        this
                    );
                    this.getView().addDependent(this._oFilterDialog);
                }

                // filterModel por defecto
                if (!this.getView().getModel("filterModel")) {
                    this.getView().setModel(new sap.ui.model.json.JSONModel({
                        Nemo: [],              // ⬅️ importante para selectedKeys
                        TiempoDispOp: "EQ",
                        TiempoIndispOp: "EQ"
                    }), "filterModel");
                }

                // modelo nemos (array en raíz)
                if (!this.getView().getModel("nemos")) {
                    this.getView().setModel(new sap.ui.model.json.JSONModel([]), "nemos");
                }

                // cargar datos
                this.loadNemos();

                this._oFilterDialog.open();
            },

            onFilterDialogCancel: function () {
                this._oFilterDialog.close();
            },
            onApplyFilters: function () {
                const { Filter, FilterOperator, FilterType } = sap.ui.model;
                const oDialog = this.byId("filterDialog");
                const fm = this.getView().getModel("filterModel");
                const data = fm ? fm.getData() : {};

                const aFilters = [];

                // ========= Helpers =========
                const _trim = (v) => (typeof v === "string" ? v.trim() : v);

                const _pushTextContains = (field, val) => {
                    const s = _trim(val);
                    if (s) aFilters.push(new Filter(field, FilterOperator.Contains, s));
                };

                const _pushEq = (field, val) => {
                    const s = _trim(val);
                    if (s !== "" && s !== null && s !== undefined) {
                        aFilters.push(new Filter(field, FilterOperator.EQ, s));
                    }
                };

                const _pushNumericEqIfNumberElseContains = (field, val) => {
                    const s = _trim(val);
                    if (!s) return;
                    // si parece número -> EQ numérico, si no -> Contains string
                    const n = Number(String(s).replace(/\./g, "").replace(",", "."));
                    if (Number.isFinite(n)) {
                        aFilters.push(new Filter(field, FilterOperator.EQ, n));
                    } else {
                        aFilters.push(new Filter(field, FilterOperator.Contains, s));
                    }
                };

                // ========= 1) NumericOpField (TiempoDisp / TiempoIndisp / RemBruta) =========
                const aControls = oDialog.findAggregatedObjects(true, (o) =>
                    o.isA && o.isA("transener.ingresos.control.NumericOpField")
                );
                aControls.forEach((c) => {
                    const f = c.getFilter();
                    if (f) aFilters.push(f);
                });

                // ========= 2) Nemo (MultiComboBox con selectedKeys) =========
                const aNemos = Array.isArray(data?.Nemo) ? data.Nemo : [];
                if (aNemos.length) {
                    const aOr = aNemos.map(k => new Filter("Nemo", FilterOperator.EQ, k)); // cambia "Nemo" por "NemoId" si aplica
                    aFilters.push(new Filter({ filters: aOr, and: false })); // OR
                }

                // ========= 3) Textuales =========
                // TipoEquipo -> Contains
                _pushTextContains("Tipoequipo", data?.Tipoequipo);

                // Equipo (Tplnr) -> Contains
                _pushTextContains("Tplnr", data?.Tplnr);

                // Observ -> Contains
                _pushTextContains("Observ", data?.Observ);

                // ========= 4) Tensión (si viene número => EQ; si no => Contains) =========
                _pushNumericEqIfNumberElseContains("Tension", data?.Tension);

                // ========= 5) Región (ComboBox) =========
                if (data?.Region) {
                    _pushEq("Region", data.Region);
                }

                // ========= 6) Aplicar filtros a la tabla =========
                const applyToTable = (tbl) => {
                    const sAgg = tbl.isA("sap.ui.table.Table") ? "rows" : "items";
                    tbl.getBinding(sAgg)?.filter(aFilters, FilterType.Application);
                };

                // si tu tabla está en un fragment dinámico con this._socFragId:
                const table = this._socFragId && sap.ui.core.Fragment.byId(this._socFragId, "EquiposTable");
                if (table) {
                    applyToTable(table);
                } else {
                    // Fallback por si cambió layout
                    const oContainer = this.byId("fragmentContainer");
                    const aFound = oContainer.findAggregatedObjects(true, (o) =>
                        (o.isA?.("sap.ui.table.Table") || o.isA?.("sap.m.Table")) &&
                        o.getId().endsWith("EquiposTable")
                    );
                    if (aFound[0]) applyToTable(aFound[0]);
                }

                oDialog.close();
            }
            ,

            loadNemos: function () {
                const oDataModel = this.getOwnerComponent().getModel();
                const oNemos = ModelHelper.getModel(this.getView(), "nemos")


                oDataModel.read("/ZabNemoSet", {
                    success: (oData) => {
                        oNemos.setData(oData.results || []); // ⬅️ array en raíz
                    },
                    error: (err) => {
                        console.error("Read failed:", err);
                        oNemos.setData([]);                  // evita fallos de binding
                    },
                    complete: () => {
                        this._oFilterDialog?.setBusy(false);
                    }
                });
            }, onClearFilters: function () {
                const { FilterType } = sap.ui.model;

                // 1) Resetear el modelo de filtros (impacta en el diálogo cuando lo abras)
                const fm = this.getView().getModel("filterModel");
                if (fm) fm.setData(this._getDefaultFilters());

                // 2) Quitar filtros aplicados a la tabla (nivel Application)
                const applyClear = (tbl) => {
                    const sAgg = tbl.isA("sap.ui.table.Table") ? "rows" : "items";
                    const oBinding = tbl.getBinding(sAgg);
                    if (oBinding) oBinding.filter([], FilterType.Application);

                    // 3) (Opcional) limpiar filtros de columnas en sap.ui.table.Table
                    if (tbl.isA("sap.ui.table.Table")) {
                        tbl.getColumns().forEach((c) => {
                            c.setFilterValue?.("");
                            c.setFiltered?.(false);
                        });
                    }
                };

                // Tabla dentro de fragment dinámico
                let table = this._socFragId && sap.ui.core.Fragment.byId(this._socFragId, "EquiposTable");
                if (table) {
                    applyClear(table);
                } else {
                    // Fallback si cambió el layout
                    const oContainer = this.byId("fragmentContainer");
                    const aFound = oContainer?.findAggregatedObjects(true, (o) =>
                        (o.isA?.("sap.ui.table.Table") || o.isA?.("sap.m.Table")) &&
                        o.getId().endsWith("EquiposTable")
                    ) || [];
                    if (aFound[0]) applyClear(aFound[0]);
                }
            }, _getDefaultFilters: function () {
                return {
                    Nemo: [],
                    Tipoequipo: "",
                    Tplnr: "",
                    Observ: "",
                    Tension: "",
                    TiempoDispOp: "EQ",
                    TiempoDisp: "",
                    TiempoIndispOp: "EQ",
                    TiempoIndisp: "",
                    RemBrutaOp: "EQ",
                    RemBruta: "",
                    Region: ""
                };
            },
        });
    });
