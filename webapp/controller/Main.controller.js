sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "transener/ingresos/utils/ModelHelper",
    "transener/ingresos/services/AsientosPrevisionales",
    "sap/ui/core/Fragment",
    "sap/ui/export/Spreadsheet",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Filter"
],
    function (Controller, ModelHelper, AsientosPrevisionales, Fragment, Spreadsheet, FilterOperator, Filter) {
        "use strict";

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
                    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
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
                        getId: (row) => `${textStr(row.Codigoequipo)}|${textStr(row.Nemo)}`,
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
                            Fechadesde: toDate(row.Fechadesde) || toDate(Desde),
                            Fechahasta: toDate(row.Fechahasta) || toDate(Hasta),
                            RemuMensual: moneyOut(row.RemuMensual),
                            Premio: moneyOut(row.Premio),
                            Observacion: row.Observacion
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
                        oVM.setProperty("/editable", false);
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
                    new Filter("Empresa", FilterOperator.EQ, sSociety)
                ];
                if (sFechaDesde) {
                    aFiltersIngresos.push(new Filter("Fechadesde", FilterOperator.GE, formatDate(sFechaDesde)));
                }
                if (sFechaHasta) {
                    aFiltersIngresos.push(new Filter("Fechahasta", FilterOperator.LE, formatDate(sFechaHasta)));
                }

                const aFiltersAutoSP = [
                    new Filter("Bukrs", FilterOperator.EQ, sSociety)
                ];
                if (sFechaDesde) {
                    aFiltersAutoSP.push(new Filter("Fechausodesde", FilterOperator.GE, sFechaDesde));
                }
                if (sFechaHasta) {
                    aFiltersAutoSP.push(new Filter("Fechausohasta", FilterOperator.LE, sFechaHasta));
                }

                const aFiltersEquipAdic = [
                    new Filter("Sociedad", FilterOperator.EQ, sSociety)
                ];
                if (sFechaDesde) {
                    aFiltersEquipAdic.push(new Filter("Fechadesde", FilterOperator.GE, sFechaDesde));
                }
                if (sFechaHasta) {
                    aFiltersEquipAdic.push(new Filter("Fechahasta", FilterOperator.LE, sFechaHasta));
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
                        totalAdicSp = aSP.reduce((sum, item) => sum + parseFloat(item.RemuMensual || 0), 0)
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
                    this.rebuildAggModels()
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
                                    that.loadNemos(empresa)
                                    this.loadTipoEquipos(empresa)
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
                    this.loadNemos(empresa)
                    this.loadTipoEquipos(empresa)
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

                const oSpreadsheet = new Spreadsheet({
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

                const oSpreadsheet = new Spreadsheet({
                    workbook: { columns: aColumns },
                    dataSource: aExportData,   // 🔹 usar los datos preprocesados
                    fileName: "IngresosPorEquipo.xlsx",
                    worker: false
                });

                oSpreadsheet.build().finally(() => oSpreadsheet.destroy());
            },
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

                const oSpreadsheet = new Spreadsheet({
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

                const oSpreadsheet = new Spreadsheet({
                    workbook: {
                        columns: aColumns
                    },
                    dataSource: aData,
                    fileName: "EquiposEspecialesAdic.xlsx",
                    worker: false
                });

                oSpreadsheet.build().finally(() => oSpreadsheet.destroy());
            },
            onExportIngBrutoSTDT: function () {
                const oModel = ModelHelper.getModel(this.getView(), "ResumenIngSTDT");
                const aData = oModel.getProperty("/");

                if (!Array.isArray(aData) || aData.length === 0) {
                    sap.m.MessageToast.show("No hay datos para exportar.");
                    return;
                }

                const aColumns = [
                    { label: "NEMO", property: "Nemo", type: "string" },
                    { label: "Capacidad de Transporte", property: "totalTrans", type: "number" },
                    { label: "Transformacion", property: "totalTransf", type: "number" },
                    { label: "Conexion", property: "TotalConexiones", type: "number" },
                    { label: "Reactivo", property: "totalReactivo", type: "number" },
                    { label: "Total", property: "totalNemo", type: "number" }

                ];

                const oSpreadsheet = new Spreadsheet({
                    workbook: {
                        columns: aColumns
                    },
                    dataSource: aData,
                    fileName: "ResumenIngBrutoSTDT.xlsx",
                    worker: false
                });

                oSpreadsheet.build().finally(() => oSpreadsheet.destroy());
            },
            onExportPerdidaSTDT: function () {
                const oModel = ModelHelper.getModel(this.getView(), "ResumenPerdidaSTDT");
                const aData = oModel.getProperty("/");

                if (!Array.isArray(aData) || aData.length === 0) {
                    sap.m.MessageToast.show("No hay datos para exportar.");
                    return;
                }

                const aColumns = [
                    { label: "NEMO", property: "Nemo", type: "string" },
                    { label: "Capacidad de Transporte", property: "totalTrans", type: "number" },
                    { label: "Transformacion", property: "totalTransf", type: "number" },
                    { label: "Conexion", property: "TotalConexiones", type: "number" },
                    { label: "Reactivo", property: "totalReactivo", type: "number" },
                    { label: "Total", property: "totalNemo", type: "number" }

                ];

                const oSpreadsheet = new Spreadsheet({
                    workbook: {
                        columns: aColumns
                    },
                    dataSource: aData,
                    fileName: "ResumenPerdidaSTDT.xlsx",
                    worker: false
                });

                oSpreadsheet.build().finally(() => oSpreadsheet.destroy());
            },
            onExportIngNetosSTDT: function () {
                const oModel = ModelHelper.getModel(this.getView(), "ResumenIngNetoSTDT");
                const aData = oModel.getProperty("/");

                if (!Array.isArray(aData) || aData.length === 0) {
                    sap.m.MessageToast.show("No hay datos para exportar.");
                    return;
                }

                const aColumns = [
                    { label: "NEMO", property: "Nemo", type: "string" },
                    { label: "Capacidad de Transporte", property: "totalTrans", type: "number" },
                    { label: "Transformacion", property: "totalTransf", type: "number" },
                    { label: "Conexion", property: "TotalConexiones", type: "number" },
                    { label: "Reactivo", property: "totalReactivo", type: "number" },
                    { label: "Total", property: "totalNemo", type: "number" }

                ];

                const oSpreadsheet = new Spreadsheet({
                    workbook: {
                        columns: aColumns
                    },
                    dataSource: aData,
                    fileName: "ResumenIngNetoSTDT.xlsx",
                    worker: false
                });

                oSpreadsheet.build().finally(() => oSpreadsheet.destroy());
            },
               onExportIngBrutoTIBA: function () {
                const oModel = ModelHelper.getModel(this.getView(), "ResumenIngTIBA");
                const aData = oModel.getProperty("/");

                if (!Array.isArray(aData) || aData.length === 0) {
                    sap.m.MessageToast.show("No hay datos para exportar.");
                    return;
                }

                const aColumns = [
                    { label: "NEMO", property: "Nemo", type: "string" },
                    { label: "Capacidad de Transporte", property: "totalTrans", type: "number" },
                    { label: "Transformacion", property: "totalTransf", type: "number" },
                    { label: "Conexion", property: "TotalConexiones", type: "number" },
                    { label: "Reactivo", property: "totalReactivo", type: "number" },
                    { label: "Total", property: "totalNemo", type: "number" }

                ];

                const oSpreadsheet = new Spreadsheet({
                    workbook: {
                        columns: aColumns
                    },
                    dataSource: aData,
                    fileName: "ResumenIngBrutoTIBA.xlsx",
                    worker: false
                });

                oSpreadsheet.build().finally(() => oSpreadsheet.destroy());
            },
            onExportPerdidaTIBA: function () {
                const oModel = ModelHelper.getModel(this.getView(), "ResumenPerdidaTIBA");
                const aData = oModel.getProperty("/");

                if (!Array.isArray(aData) || aData.length === 0) {
                    sap.m.MessageToast.show("No hay datos para exportar.");
                    return;
                }

                const aColumns = [
                    { label: "NEMO", property: "Nemo", type: "string" },
                    { label: "Capacidad de Transporte", property: "totalTrans", type: "number" },
                    { label: "Transformacion", property: "totalTransf", type: "number" },
                    { label: "Conexion", property: "TotalConexiones", type: "number" },
                    { label: "Reactivo", property: "totalReactivo", type: "number" },
                    { label: "Total", property: "totalNemo", type: "number" }

                ];

                const oSpreadsheet = new Spreadsheet({
                    workbook: {
                        columns: aColumns
                    },
                    dataSource: aData,
                    fileName: "ResumenPerdidaTIBA.xlsx",
                    worker: false
                });

                oSpreadsheet.build().finally(() => oSpreadsheet.destroy());
            },
            onExportIngNetosTIBA: function () {
                const oModel = ModelHelper.getModel(this.getView(), "ResumenIngNetoTIBA");
                const aData = oModel.getProperty("/");

                if (!Array.isArray(aData) || aData.length === 0) {
                    sap.m.MessageToast.show("No hay datos para exportar.");
                    return;
                }

                const aColumns = [
                    { label: "NEMO", property: "Nemo", type: "string" },
                    { label: "Capacidad de Transporte", property: "totalTrans", type: "number" },
                    { label: "Transformacion", property: "totalTransf", type: "number" },
                    { label: "Conexion", property: "TotalConexiones", type: "number" },
                    { label: "Reactivo", property: "totalReactivo", type: "number" },
                    { label: "Total", property: "totalNemo", type: "number" }

                ];

                const oSpreadsheet = new Spreadsheet({
                    workbook: {
                        columns: aColumns
                    },
                    dataSource: aData,
                    fileName: "ResumenIngNetoTIBA.xlsx",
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
                const compName = this.getOwnerComponent().getMetadata().getName(); // ej: "transener.ingresos.Component"
                const ns = compName.replace(/\.Component$/, "").replace(/\./g, "/");
                const templateUrl = sap.ui.require.toUrl(`${ns}/templates/AsientoTemplate.xlsx`);

                AsientosPrevisionales.generarAsientoDesdeTemplate(this.getView(), {
                    tipo: "ingresos",
                    templateUrl
                });
                AsientosPrevisionales.generarAsientoDesdeTemplate(this.getView(), {
                    tipo: "perdidas",
                    templateUrl
                });
                AsientosPrevisionales.generarAsientoDesdeTemplate(this.getView(), {
                    tipo: "premios",
                    templateUrl
                });


                // AsientosPrevisionales.generarAsientoIngresos(this.getView());
                // AsientosPrevisionales.generarAsientoPerdidas(this.getView());
                // AsientosPrevisionales.generarAsientoPremio(this.getView());
            },

            onOpenFilterDialog: function () {
                const empresa = ModelHelper.getModel(this.getView(), "Empresa").getProperty("/selectedSociety")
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
                this.loadNemos(empresa);
                this.loadTipoEquipos(empresa)
                this._oFilterDialog.open();
            },

            onFilterDialogCancel: function () {
                this._oFilterDialog.close();
            },
            onApplyFilters: function () {
                const { Filter, FilterOperator } = sap.ui.model;
                const oDialog = this.byId("filterDialog");
                const data = this.getView().getModel("filterModel")?.getData() || {};
                const filters = [];

                const trimVal = (v) => (typeof v === "string" ? v.trim() : v);

                const addContains = (f, v) => {
                    const s = trimVal(v);
                    if (s) filters.push(new Filter(f, FilterOperator.Contains, s));
                };

                const addEquals = (f, v) => {
                    const s = trimVal(v);
                    if (s !== "" && s != null) filters.push(new Filter(f, FilterOperator.EQ, s));
                };

                // == NUEVO: helpers para múltiples valores ==
                const addMultiEq = (field, valueOrArray) => {
                    if (valueOrArray == null || valueOrArray === "") return;
                    const arr = Array.isArray(valueOrArray) ? valueOrArray : [valueOrArray];
                    const clean = arr.map((v) => trimVal(v)).filter((v) => v !== "" && v != null);
                    if (!clean.length) return;
                    if (clean.length === 1) {
                        filters.push(new Filter(field, FilterOperator.EQ, clean[0]));
                    } else {
                        filters.push(new Filter({
                            filters: clean.map((v) => new Filter(field, FilterOperator.EQ, v)),
                            and: false // OR
                        }));
                    }
                };

                const addMultiContains = (field, valueOrArray) => {
                    if (valueOrArray == null || valueOrArray === "") return;
                    const arr = Array.isArray(valueOrArray) ? valueOrArray : [valueOrArray];
                    const clean = arr.map((v) => trimVal(v)).filter((v) => v);
                    if (!clean.length) return;
                    if (clean.length === 1) {
                        filters.push(new Filter(field, FilterOperator.Contains, clean[0]));
                    } else {
                        filters.push(new Filter({
                            filters: clean.map((v) => new Filter(field, FilterOperator.Contains, v)),
                            and: false // OR
                        }));
                    }
                };
                // ===========================================

                const addNumEqElseContains = (f, v) => {
                    const s = trimVal(v); if (!s) return;
                    const n = Number(String(s).replace(/\./g, "").replace(",", "."));
                    filters.push(Number.isFinite(n)
                        ? new Filter(f, FilterOperator.EQ, n)
                        : new Filter(f, FilterOperator.Contains, s));
                };

                // NumericOpField (deja tal cual)
                oDialog.findAggregatedObjects(true, (o) => o.isA && o.isA("transener.ingresos.control.NumericOpField"))
                    .forEach(c => { const f = c.getFilter?.(); if (f) filters.push(f); });

                // Nemo (OR) — ya lo tenías
                const nemos = Array.isArray(data?.Nemo) ? data.Nemo : [];
                if (nemos.length) {
                    filters.push(new Filter({
                        filters: nemos.map(k => new Filter("Nemo", FilterOperator.EQ, k)),
                        and: false
                    }));
                }

                // == Tipoequipo (MultiComboBox) ==
                addMultiEq("Tipoequipo", data?.Tipoequipo);

                // Textuales (si en el futuro los hacés múltiples, cambiá por addMultiContains)
                addContains("Codigoequipo", data?.Tplnr);
                addContains("Bde", data?.Bde);
                addContains("IdPagotran", data?.IdPagotran);
                addContains("Observ", data?.Observ);

                // Tensión
                addNumEqElseContains("Tension", data?.Tension);

                // Región (si pasa a multi, reemplazá por addMultiEq)
                if (data?.Region) addEquals("Region", data.Region);

                this._applyFiltersToAllTables(filters);
                oDialog.close();
            },



            loadNemos: function (society) {
                const oDataModel = this.getOwnerComponent().getModel();

                oDataModel.read("/ZabNemoSet", {
                    success: (oData) => {
                        let aFilteredResults = oData.results.filter(item => item.Bukrs === society);

                        // Caso especial: si society = 300, incluir también TINDBABT de Bukrs 100
                        if (society === "300") {
                            const aExtra = oData.results.filter(item => item.Bukrs === "100" && item.Nemo === "TINDBABT");

                            // Evitar duplicados por seguridad
                            const seen = new Set(aFilteredResults.map(r => `${r.Bukrs}|${r.Nemo}`));
                            aExtra.forEach(r => {
                                const key = `${r.Bukrs}|${r.Nemo}`;
                                if (!seen.has(key)) {
                                    aFilteredResults.push(r);
                                    seen.add(key);
                                }
                            });
                        }

                        const oJsonModel = new sap.ui.model.json.JSONModel(aFilteredResults);
                        this.getView().setModel(oJsonModel, "nemos");
                    },
                    error: (oError) => {
                        console.error("Read failed:", oError);
                    }
                });
            },
            loadTipoEquipos: function (empresa) {
                const JSONModel = sap.ui.model.json.JSONModel;

                // Listas por empresa
                const LISTA_100 = ["CON", "LIN", "RAM", "REC", "SER", "SHU", "SIN", "TRA"];
                const LISTA_300 = ["CON", "ET", "LIN", "RAM", "SHU", "TRA"];

                const cod = String(empresa ?? "").trim();

                // Buscar modelo existente o crear uno nuevo
                let oModel = ModelHelper.getModel(this.getView(), "Tipoequipos");
                if (!oModel) {
                    oModel = new JSONModel();
                    this.getView().setModel(oModel, "Tipoequipos");
                }

                // Determinar lista según empresa
                const lista = cod === "300" ? LISTA_300 : LISTA_100;

                // Setear datos en el modelo
                oModel.setData({
                    items: lista.map((key) => ({
                        Key: key,
                        Text: key
                    }))
                });
            }
            ,

            onClearFilters: function () {
                const { FilterType } = sap.ui.model;

                // 1) Resetear modelo de filtros
                const fm = this.getView().getModel("filterModel");
                if (fm) {
                    const defaults = (typeof this._getDefaultFilters === "function")
                        ? this._getDefaultFilters()
                        : {};
                    fm.setData(defaults);
                }

                // ===== helpers =====
                const collectTables = (rootCtrl) => {
                    if (!rootCtrl || !rootCtrl.findAggregatedObjects) return [];

                    // Tablas directas (m.Table, ui.table.Table)
                    const plain = rootCtrl.findAggregatedObjects(true, (o) =>
                        (o.isA?.("sap.ui.table.Table") || o.isA?.("sap.m.Table"))
                    );

                    // SmartTable -> tabla interna
                    const smarts = rootCtrl.findAggregatedObjects(true, (o) =>
                        o.isA?.("sap.ui.comp.smarttable.SmartTable")
                    ).map(st => {
                        try { return st.getTable?.(); } catch (e) { return null; }
                    }).filter(Boolean);

                    // Unificar y deduplicar por id
                    const all = [...plain, ...smarts];
                    const byId = new Map(all.map(t => [t.getId?.() || Math.random(), t]));
                    return Array.from(byId.values());
                };

                const clearOnTable = (tbl) => {
                    const agg = tbl.isA("sap.ui.table.Table") ? "rows" : "items";
                    const binding = tbl.getBinding?.(agg);
                    if (binding) {
                        // 2) Quitar filtros (nivel Application)
                        binding.filter([], FilterType.Application);
                        // (opcional) también podés limpiar sorters si querés:
                        // binding.sort([]);
                    }

                    // 3) Limpiar filtros de columnas (ui.table.Table)
                    if (tbl.isA("sap.ui.table.Table")) {
                        tbl.getColumns().forEach((c) => {
                            c.setFilterValue?.("");
                            c.setFiltered?.(false);
                            // (opcional) limpiar sort visual:
                            // c.setSorted?.(false);
                            // c.setSortOrder?.(sap.ui.table.SortOrder.None);
                        });
                    }
                };

                // 4) Buscar en el contenedor de fragments si existe; si no, en toda la vista
                const root = this.byId("fragmentContainer") || this.getView();
                const tables = collectTables(root);

                tables.forEach(clearOnTable);
            },

            _getDefaultFilters: function () {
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

            // _buildAggregatesFromIngresosEquipos: function ({
            //     sumField = "RemBruta",
            //     valueSelector = null,
            //     inModel = "IngresosEquipos",
            //     outModelBase = "ResumenIng",
            //     exposeBreakdowns = false
            // } = {}) {
            //     const JSONModel = sap.ui.model.json.JSONModel;

            //     // ===== helpers =====
            //     const safeUpper = (x) => String(x ?? "").toUpperCase().trim();
            //     const normalize = (s) => String(s ?? "")
            //         .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            //         .toUpperCase().trim();

            //     const toNumber = (v) => {
            //         if (v === null || v === undefined || v === "") return 0;
            //         if (typeof v === "number") return Number.isFinite(v) ? parseFloat(v.toFixed(5)) : 0;
            //         const s = String(v).trim();
            //         if (!s) return 0;
            //         const normalized = (s.includes(",") && s.includes(".")) ? s.replace(/\./g, "").replace(",", ".")
            //             : s.replace(",", ".");
            //         const n = parseFloat(normalized);
            //         return Number.isFinite(n) ? parseFloat(n.toFixed(5)) : 0;
            //     };

            //     const pickValue = (row) => {
            //         if (typeof valueSelector === "function") return toNumber(valueSelector(row));
            //         return toNumber(row?.[sumField]);
            //     };

            //     const bucketOf = (tipo) => {
            //         const t = normalize(tipo);
            //         if (t.startsWith("TRA")) return "Transf";
            //         if (t.includes("REC")) return "Reactivo";
            //         if ((t.includes("LIN") || t.includes("LINEA")) && !t.startsWith("TRANSF")) return "Trans";
            //         if (t.includes("CON")) return "Conexiones";
            //         return null;
            //     };

            //     const customOrder = [
            //         "TRANSENE", "ENCORAWT", "TPORTEAT", "COBRALRT", "INTESA3T", "INTESA2T", "INTESA4T",
            //         "TRANCUYT", "INTESA6T", "LICASAAT", "INTESA7T", "CATELECT", "TRIOCORT", "INTSAROT",
            //         "INTRERIT", "INTATLAT", "TRACOBAT", "INTESART", "YACYLECT", "LITLSAWT", "LITLSGET",
            //         "LITLSA2T", "LINSAFAT", "LIMSASAT", "TINDBABT", "CTMERTIT", "TESARGAT"
            //     ];
            //     const orderMap = new Map(customOrder.map((code, idx) => [code, idx]));

            //     const asArray = (v) => {
            //         if (!v) return [];
            //         if (Array.isArray(v)) return v;
            //         if (v.results && Array.isArray(v.results)) return v.results;
            //         return [v];
            //     };

            //     const publish = (name, data) => {
            //         const model = new JSONModel(Array.isArray(data) ? data : (data || {}));
            //         this.getView().setModel(model, name);
            //         const m = this.getView().getModel(name);
            //         if (m && m.refresh) m.refresh(true);
            //     };

            //     // ===== sociedad segura =====
            //     let sociedad = "100";
            //     try {
            //         sociedad =
            //             this.getView().getModel("Empresa")?.getProperty("/selectedSociety") ??
            //             (window.ModelHelper ? ModelHelper.getModel(this.getView(), "Empresa")?.getProperty("/selectedSociety") : null) ??
            //             "100";
            //     } catch (e) {
            //         // fallback ya puesto en "100"
            //     }
            //     const isSoc300 = String(sociedad) === "300";

            //     // ===== obtener modelo de entrada y filas =====
            //     const inM = this.getView().getModel(inModel);
            //     if (!inM) {
            //         // publica vacío para no romper bindings
            //         if (isSoc300) {
            //             publish(`${outModelBase}TIBA`, []);
            //             publish(`${outModelBase}STDT`, []);
            //             publish(`${outModelBase}`, []); // alias combinado
            //         } else {
            //             publish(outModelBase, []);
            //         }
            //         return [];
            //     }

            //     let raw = null;
            //     try {
            //         // JSONModel → getData(); OData v2/JSONModel → getProperty("/")
            //         raw = (typeof inM.getData === "function") ? inM.getData() : inM.getProperty("/");
            //     } catch (e) {
            //         raw = inM.getProperty("/") || null;
            //     }
            //     const rowsAll = asArray(raw);

            //     // ===== split por sociedad 300 =====
            //     const rowsTIBA = rowsAll.filter(r => normalize(r?.Nemo) === "TINDBABT");
            //     const rowsSTDT = rowsAll.filter(r => normalize(r?.Nemo) !== "TINDBABT");

            //     const buildSummary = (inputRows) => {
            //         const agg = new Map();
            //         for (const r of inputRows) {
            //             const nemo = String(r?.Nemo ?? "").trim() || "---";
            //             const bucket = bucketOf(r?.Tipoequipo ?? r?.tipoEquipo ?? r?.TipoEquipo);
            //             if (!bucket) continue;
            //             const val = pickValue(r) || 0;

            //             if (!agg.has(nemo)) {
            //                 agg.set(nemo, {
            //                     Nemo: nemo,
            //                     totalTransf: 0,
            //                     totalReactivo: 0,
            //                     totalTrans: 0,
            //                     TotalConexiones: 0,
            //                     totalNemo: 0
            //                 });
            //             }
            //             const node = agg.get(nemo);
            //             if (bucket === "Transf") node.totalTransf += val;
            //             if (bucket === "Reactivo") node.totalReactivo += val;
            //             if (bucket === "Trans") node.totalTrans += val;
            //             if (bucket === "Conexiones") node.TotalConexiones += val;
            //         }

            //         const arr = Array.from(agg.values()).map(n => ({
            //             ...n,
            //             totalNemo: (n.totalTransf || 0) + (n.totalReactivo || 0) + (n.totalTrans || 0) + (n.TotalConexiones || 0)
            //         }));

            //         arr.sort((a, b) => {
            //             const ak = normalize(a.Nemo), bk = normalize(b.Nemo);
            //             const ai = orderMap.has(ak) ? orderMap.get(ak) : Infinity;
            //             const bi = orderMap.has(bk) ? orderMap.get(bk) : Infinity;
            //             return (ai !== bi) ? ai - bi : a.Nemo.localeCompare(b.Nemo, undefined, { numeric: true });
            //         });

            //         const only = (field) => arr.map(({ Nemo, [field]: v }) => ({ Nemo, [field]: v }));

            //         const grandTotals = arr.reduce((acc, n) => ({
            //             totalTransf: acc.totalTransf + n.totalTransf,
            //             totalReactivo: acc.totalReactivo + n.totalReactivo,
            //             totalTrans: acc.totalTrans + n.totalTrans,
            //             TotalConexiones: acc.TotalConexiones + n.TotalConexiones,
            //             totalNemo: acc.totalNemo + n.totalNemo
            //         }), { totalTransf: 0, totalReactivo: 0, totalTrans: 0, TotalConexiones: 0, totalNemo: 0 });

            //         return { summary: arr, only, grandTotals };
            //     };

            //     // ===== publicar =====
            //     if (isSoc300) {
            //         const { summary: sTIBA, only: onlyTIBA, grandTotals: gTIBA } = buildSummary(rowsTIBA);
            //         const { summary: sSTDT, only: onlySTDT, grandTotals: gSTDT } = buildSummary(rowsSTDT);

            //         // modelos separados
            //         publish(`${outModelBase}TIBA`, sTIBA);
            //         publish(`${outModelBase}TIBAGrandTotals`, gTIBA);
            //         publish(`${outModelBase}STDT`, sSTDT);
            //         publish(`${outModelBase}STDTGrandTotals`, gSTDT);

            //         // alias combinado bajo el nombre base (compatibilidad con bindings existentes)
            //         publish(`${outModelBase}`, [].concat(sTIBA, sSTDT));
            //         publish(`${outModelBase}GrandTotals`, {
            //             totalTransf: (gTIBA.totalTransf || 0) + (gSTDT.totalTransf || 0),
            //             totalReactivo: (gTIBA.totalReactivo || 0) + (gSTDT.totalReactivo || 0),
            //             totalTrans: (gTIBA.totalTrans || 0) + (gSTDT.totalTrans || 0),
            //             TotalConexiones: (gTIBA.TotalConexiones || 0) + (gSTDT.TotalConexiones || 0),
            //             totalNemo: (gTIBA.totalNemo || 0) + (gSTDT.totalNemo || 0)
            //         });

            //         if (exposeBreakdowns) {
            //             publish(`${outModelBase}TIBATransf`, onlyTIBA("totalTransf"));
            //             publish(`${outModelBase}TIBAReactivo`, onlyTIBA("totalReactivo"));
            //             publish(`${outModelBase}TIBATrans`, onlyTIBA("totalTrans"));
            //             publish(`${outModelBase}TIBAConexiones`, onlyTIBA("TotalConexiones"));
            //             publish(`${outModelBase}TIBATotal`, onlyTIBA("totalNemo"));

            //             publish(`${outModelBase}STDTTransf`, onlySTDT("totalTransf"));
            //             publish(`${outModelBase}STDTReactivo`, onlySTDT("totalReactivo"));
            //             publish(`${outModelBase}STDTTrans`, onlySTDT("totalTrans"));
            //             publish(`${outModelBase}STDTConexiones`, onlySTDT("TotalConexiones"));
            //             publish(`${outModelBase}STDTTotal`, onlySTDT("totalNemo"));
            //         }
            //         return [].concat(sTIBA, sSTDT);
            //     } else {
            //         const { summary, only, grandTotals } = buildSummary(rowsAll);
            //         publish(outModelBase, summary);
            //         publish(`${outModelBase}GrandTotals`, grandTotals);
            //         if (exposeBreakdowns) {
            //             publish(`${outModelBase}Transf`, only("totalTransf"));
            //             publish(`${outModelBase}Reactivo`, only("totalReactivo"));
            //             publish(`${outModelBase}Trans`, only("totalTrans"));
            //             publish(`${outModelBase}Conexiones`, only("TotalConexiones"));
            //             publish(`${outModelBase}Total`, only("totalNemo"));
            //         }
            //         return summary;
            //     }
            // },
            _buildAggregatesFromIngresosEquipos: function ({
                sumField = "RemBruta",
                valueSelector = null,
                inModel = "IngresosEquipos",   // STDT
                outModelBase = "ResumenIng",
                exposeBreakdowns = false
            } = {}) {
                const JSONModel = sap.ui.model.json.JSONModel;

                // ===== helpers =====
                const normalize = (s) => String(s ?? "")
                    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
                    .toUpperCase().trim();

                const toNumber = (v) => {
                    if (v === null || v === undefined || v === "") return 0;
                    if (typeof v === "number") return Number.isFinite(v) ? parseFloat(v.toFixed(5)) : 0;
                    const s = String(v).trim();
                    if (!s) return 0;
                    const normalized = (s.includes(",") && s.includes(".")) ? s.replace(/\./g, "").replace(",", ".")
                        : s.replace(",", ".");
                    const n = parseFloat(normalized);
                    return Number.isFinite(n) ? parseFloat(n.toFixed(5)) : 0;
                };

                // Para evitar errores de coma flotante acumulativa
                const add5 = (a, b) => parseFloat(((a || 0) + (b || 0)).toFixed(5));

                const pickValue = (row) => {
                    if (typeof valueSelector === "function") return toNumber(valueSelector(row));
                    return toNumber(row?.[sumField]);
                };

                const bucketOf = (tipo) => {
                    const t = normalize(tipo);
                    if (t.startsWith("TRA")) return "Transf";
                    if (t.includes("REC")) return "Reactivo";
                    if ((t.includes("LIN") || t.includes("LINEA")) && !t.startsWith("TRANSF")) return "Trans";
                    if (t.includes("CON")) return "Conexiones";
                    return null;
                };

                const customOrder = [
                    "TRANSENE", "ENCORAWT", "TPORTEAT", "COBRALRT", "INTESA3T", "INTESA2T", "INTESA4T",
                    "TRANCUYT", "INTESA6T", "LICASAAT", "INTESA7T", "CATELECT", "TRIOCORT", "INTSAROT",
                    "INTRERIT", "INTATLAT", "TRACOBAT", "INTESART", "YACYLECT", "LITLSAWT", "LITLSGET",
                    "LITLSA2T", "LINSAFAT", "LIMSASAT", "TINDBABT", "CTMERTIT", "TESARGAT"
                ];
                const orderMap = new Map(customOrder.map((code, idx) => [code, idx]));

                const asArray = (v) => {
                    if (!v) return [];
                    if (Array.isArray(v)) return v;
                    if (v.results && Array.isArray(v.results)) return v.results;
                    return [v];
                };

                const publish = (name, data) => {
                    const model = new JSONModel(Array.isArray(data) ? data : (data || {}));
                    this.getView().setModel(model, name);
                    const m = this.getView().getModel(name);
                    if (m && m.refresh) m.refresh(true);
                };

                // ===== sociedad segura =====
                let sociedad = "100";
                try {
                    sociedad =
                        this.getView().getModel("Empresa")?.getProperty("/selectedSociety") ??
                        (window.ModelHelper ? ModelHelper.getModel(this.getView(), "Empresa")?.getProperty("/selectedSociety") : null) ??
                        "100";
                } catch (e) {
                    // fallback "100"
                }
                const isSoc300 = String(sociedad) === "300";

                // ===== obtener modelos de entrada =====
                // STDT siempre sale del inModel (por defecto "IngresosEquipos")
                const inM_STDT = this.getView().getModel(inModel);
                // TIBA sólo si empresa 300, de "IngresosEquiposTIBA"
                const inM_TIBA = isSoc300 ? this.getView().getModel("IngresosEquiposTIBA") : null;

                // si no existe ninguno, publicar vacíos y salir
                if (!inM_STDT && !inM_TIBA) {
                    if (isSoc300) {
                        publish(`${outModelBase}TIBA`, []);
                        publish(`${outModelBase}STDT`, []);
                        publish(`${outModelBase}`, []);
                        publish(`${outModelBase}TIBAGrandTotals`, { totalTransf: 0, totalReactivo: 0, totalTrans: 0, TotalConexiones: 0, totalNemo: 0 });
                        publish(`${outModelBase}STDTGrandTotals`, { totalTransf: 0, totalReactivo: 0, totalTrans: 0, TotalConexiones: 0, totalNemo: 0 });
                        publish(`${outModelBase}GrandTotals`, { totalTransf: 0, totalReactivo: 0, totalTrans: 0, TotalConexiones: 0, totalNemo: 0 });
                    } else {
                        publish(outModelBase, []);
                        publish(`${outModelBase}GrandTotals`, { totalTransf: 0, totalReactivo: 0, totalTrans: 0, TotalConexiones: 0, totalNemo: 0 });
                    }
                    return [];
                }

                const getRows = (model) => {
                    if (!model) return [];
                    try {
                        const raw = (typeof model.getData === "function")
                            ? model.getData()
                            : model.getProperty("/");
                        return asArray(raw);
                    } catch (e) {
                        return [];
                    }
                };

                // Cargar filas fuente según regla empresa 300
                const rowsSTDT = getRows(inM_STDT);
                const rowsTIBA = isSoc300 ? getRows(inM_TIBA) : [];
                const rowsAll = isSoc300 ? rowsSTDT.concat(rowsTIBA) : rowsSTDT;

                // ===== build summary =====
                const buildSummary = (inputRows) => {
                    const agg = new Map();
                    for (const r of inputRows) {
                        const nemo = String(r?.Nemo ?? "").trim() || "---";
                        const bucket = bucketOf(r?.Tipoequipo ?? r?.tipoEquipo ?? r?.TipoEquipo);
                        if (!bucket) continue;

                        const val = pickValue(r) || 0;

                        if (!agg.has(nemo)) {
                            agg.set(nemo, {
                                Nemo: nemo,
                                totalTransf: 0,
                                totalReactivo: 0,
                                totalTrans: 0,
                                TotalConexiones: 0,
                                totalNemo: 0
                            });
                        }

                        const node = agg.get(nemo);
                        if (bucket === "Transf") node.totalTransf = add5(node.totalTransf, val);
                        if (bucket === "Reactivo") node.totalReactivo = add5(node.totalReactivo, val);
                        if (bucket === "Trans") node.totalTrans = add5(node.totalTrans, val);
                        if (bucket === "Conexiones") node.TotalConexiones = add5(node.TotalConexiones, val);
                    }

                    const arr = Array.from(agg.values()).map(n => ({
                        ...n,
                        totalNemo: parseFloat(((n.totalTransf || 0) + (n.totalReactivo || 0) + (n.totalTrans || 0) + (n.TotalConexiones || 0)).toFixed(5))
                    }));

                    arr.sort((a, b) => {
                        const ak = normalize(a.Nemo), bk = normalize(b.Nemo);
                        const ai = orderMap.has(ak) ? orderMap.get(ak) : Infinity;
                        const bi = orderMap.has(bk) ? orderMap.get(bk) : Infinity;
                        return (ai !== bi) ? ai - bi : a.Nemo.localeCompare(b.Nemo, undefined, { numeric: true });
                    });

                    const only = (field) => arr.map(({ Nemo, [field]: v }) => ({ Nemo, [field]: v }));

                    const grandTotals = arr.reduce((acc, n) => ({
                        totalTransf: add5(acc.totalTransf, n.totalTransf),
                        totalReactivo: add5(acc.totalReactivo, n.totalReactivo),
                        totalTrans: add5(acc.totalTrans, n.totalTrans),
                        TotalConexiones: add5(acc.TotalConexiones, n.TotalConexiones),
                        totalNemo: add5(acc.totalNemo, n.totalNemo)
                    }), { totalTransf: 0, totalReactivo: 0, totalTrans: 0, TotalConexiones: 0, totalNemo: 0 });

                    return { summary: arr, only, grandTotals };
                };

                // ===== publicar =====
                if (isSoc300) {
                    const { summary: sTIBA, only: onlyTIBA, grandTotals: gTIBA } = buildSummary(rowsTIBA);
                    const { summary: sSTDT, only: onlySTDT, grandTotals: gSTDT } = buildSummary(rowsSTDT);

                    // modelos separados
                    publish(`${outModelBase}TIBA`, sTIBA);
                    publish(`${outModelBase}TIBAGrandTotals`, gTIBA);
                    publish(`${outModelBase}STDT`, sSTDT);
                    publish(`${outModelBase}STDTGrandTotals`, gSTDT);

                    // alias combinado bajo el nombre base (compatibilidad con bindings existentes)
                    publish(`${outModelBase}`, [].concat(sTIBA, sSTDT));
                    publish(`${outModelBase}GrandTotals`, {
                        totalTransf: add5(gTIBA.totalTransf, gSTDT.totalTransf),
                        totalReactivo: add5(gTIBA.totalReactivo, gSTDT.totalReactivo),
                        totalTrans: add5(gTIBA.totalTrans, gSTDT.totalTrans),
                        TotalConexiones: add5(gTIBA.TotalConexiones, gSTDT.TotalConexiones),
                        totalNemo: add5(gTIBA.totalNemo, gSTDT.totalNemo)
                    });

                    if (exposeBreakdowns) {
                        publish(`${outModelBase}TIBATransf`, onlyTIBA("totalTransf"));
                        publish(`${outModelBase}TIBAReactivo`, onlyTIBA("totalReactivo"));
                        publish(`${outModelBase}TIBATrans`, onlyTIBA("totalTrans"));
                        publish(`${outModelBase}TIBAConexiones`, onlyTIBA("TotalConexiones"));
                        publish(`${outModelBase}TIBATotal`, onlyTIBA("totalNemo"));

                        publish(`${outModelBase}STDTTransf`, onlySTDT("totalTransf"));
                        publish(`${outModelBase}STDTReactivo`, onlySTDT("totalReactivo"));
                        publish(`${outModelBase}STDTTrans`, onlySTDT("totalTrans"));
                        publish(`${outModelBase}STDTConexiones`, onlySTDT("TotalConexiones"));
                        publish(`${outModelBase}STDTTotal`, onlySTDT("totalNemo"));
                    }

                    return [].concat(sTIBA, sSTDT);
                } else {
                    const { summary, only, grandTotals } = buildSummary(rowsAll);
                    publish(outModelBase, summary);
                    publish(`${outModelBase}GrandTotals`, grandTotals);

                    if (exposeBreakdowns) {
                        publish(`${outModelBase}Transf`, only("totalTransf"));
                        publish(`${outModelBase}Reactivo`, only("totalReactivo"));
                        publish(`${outModelBase}Trans`, only("totalTrans"));
                        publish(`${outModelBase}Conexiones`, only("TotalConexiones"));
                        publish(`${outModelBase}Total`, only("totalNemo"));
                    }

                    return summary;
                }
            },
            rebuildAggModels: function () {

                // Ingresos
                this._buildAggregatesFromIngresosEquipos({
                    sumField: "RemBruta",
                    outModelBase: "ResumenIng"
                });

                // Pérdida
                this._buildAggregatesFromIngresosEquipos({
                    sumField: "Perdida",
                    outModelBase: "ResumenPerdida",
                });

                // Premio
                this._buildAggregatesFromIngresosEquipos({
                    sumField: "RemNeta",
                    outModelBase: "ResumenIngNeto",
                });
            },
            _applyFiltersToAllTables: function (aFilters) {
                const { FilterType } = sap.ui.model;

                // 1) Coleccionar todas las tablas (m.Table, ui.table.Table y SmartTable->innerTable)
                const collectTables = (rootCtrl) => {
                    if (!rootCtrl || !rootCtrl.findAggregatedObjects) return [];

                    // Tablas "crudas"
                    const plainTables = rootCtrl.findAggregatedObjects(true, (o) =>
                        (o.isA?.("sap.ui.table.Table") || o.isA?.("sap.m.Table")) &&
                        (o.getVisible ? o.getVisible() !== false : true)        // sólo visibles
                    );

                    // SmartTables -> traemos la tabla interna
                    const smartInner = rootCtrl.findAggregatedObjects(true, (o) =>
                        o.isA?.("sap.ui.comp.smarttable.SmartTable")
                    ).map(st => {
                        try { return st.getTable?.(); } catch (e) { return null; }
                    }).filter(Boolean);

                    // Unificar y deduplicar por id
                    const all = [...plainTables, ...smartInner];
                    const byId = new Map(all.map(t => [t.getId?.() || Math.random(), t]));
                    return Array.from(byId.values());
                };

                // 2) Dónde buscar: toda la vista (incluye fragments agregados como dependents/contenedores)
                const root = this.getView();

                // Si usás un container específico para insertar fragments, podés usarlo:
                // const root = this.byId("fragmentContainer") || this.getView();

                const tables = collectTables(root);

                // 3) Aplicar filtros a cada binding (rows/items). Ignora las que no tienen binding listo.
                tables.forEach((tbl) => {
                    const agg = tbl.isA("sap.ui.table.Table") ? "rows" : "items";
                    const binding = tbl.getBinding?.(agg);
                    if (binding) {
                        binding.filter(aFilters, FilterType.Application);
                    }
                });
            },



        });
    });
