sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "transener/ingresos/utils/ModelHelper",
    "transener/ingresos/services/AsientosPrevisionales",
    "sap/ui/core/Fragment",
    "sap/ui/export/Spreadsheet",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Filter",
    "transener/ingresos/utils/ExportHelper"
],
    function (Controller, ModelHelper, AsientosPrevisionales, Fragment, Spreadsheet, FilterOperator, Filter, ExportHelper) {
        "use strict";

        return Controller.extend("transener.ingresos.controller.Main", {
            onInit: function () {
                const oView = this.getView()
                ModelHelper.getModel(oView, "Empresa").setData({ selectedSociety: "" })

                ModelHelper.getModel(oView, "premioModel").setData({ "Premio": "" })
                const oViewModel = new sap.ui.model.json.JSONModel({
                    fechaDesde: null,
                    fechaHasta: null,
                    editable: false
                });
                this.getView().setModel(oViewModel, "viewModel");
                  var oMesModel = new sap.ui.model.json.JSONModel();
                oMesModel.loadData(jQuery.sap.getModulePath("transener.ingresos.model", "/meses.json"));
                this.getView().setModel(oMesModel, "MesesModel");
const iCurrentYear = new Date().getFullYear();
  const aAnios = [];

  for (let y = iCurrentYear; y >= iCurrentYear - 10; y--) {
    aAnios.push({ key: String(y), text: String(y) });
  }

  this.getView().setModel(new sap.ui.model.json.JSONModel({ anios: aAnios }), "AniosModel");

  // set default (si querés)
  this.getView().byId("anioComboBox").setSelectedKey(String(iCurrentYear));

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
                            RemuMensual: row.ValorMes === 0 ? "0.00" : row.ValorMes,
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
                            Id: row.Id,
                            Sociedad: sociedad,
                            Nemo: row.Nemo,
                            TipoEquipo: row.TipoEquipo,
                            DescEquipo: row.DescEquipo,
                            Fechadesde: toDate(row.Fechadesde) || toDate(Desde),
                            Fechahasta: toDate(row.Fechahasta) || toDate(Hasta),
                            RemuMensual: moneyOut(row.RemuMensual),
                            Premio: moneyOut(row.Premio),
                            Flagpremia: row.Flagpremia === true ? "X" : "",
                            Observacion: row.Observacion
                        })
                    }
                ];

                if (String(sociedad) === "300") {
    sources.push({
        name: "IngresosSetTIBA",
        model: this.getView().getModel("IngresosEquiposTIBA"),
        rootPath: "/",
        entityPath: "/IngresosSet",
        getId: (row) => `${textStr(row.Codigoequipo)}|${textStr(row.Nemo)}`,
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
    });
}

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
                        //const rows = asArray(raw).filter(hasObs);
                        const rows = asArray(raw)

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
                        this.loadData(false)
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
                        this.loadData(false)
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
            loadData: async function (vSource) {
                const emptySPRow = () => ({
                    Nemo: "",
                    TipoEquipo: "",
                    DescEquipo: "",
                    RemuMensual: "",
                    Premio: "",
                    Observacion: "",
                    Flagpremia: false
                });

                const ensureRows = (arr, targetLen, factory) => {
                    const a = Array.isArray(arr) ? arr.slice() : [];
                    while (a.length < targetLen) a.push(factory());
                    return a.slice(0, targetLen);
                };

                // ✅ helper: normaliza booleanos típicos (true/false, "X", "true", "1", etc.)
                const normBool = (v) => {
                    if (typeof v === "boolean") return v;
                    if (typeof v === "string") {
                        const s = v.trim().toLowerCase();
                        if (s === "x" || s === "true" || s === "1" || s === "si" || s === "sí") return true;
                        if (s === "" || s === "false" || s === "0" || s === "no") return false;
                    }
                    return !!v;
                };

                // ✅ FIX: parsea bien valores tipo "1233.00" (decimal con punto)
                // y también "1.233,00" (miles con punto + decimal con coma)
                const normalizeMoney = (v) => {
                    if (v === null || v === undefined) return "";
                    let s = String(v).trim();
                    if (!s) return "";

                    // Si hay coma, asumimos coma decimal (ES/AR): 1.234,56
                    if (s.includes(",")) {
                        s = s.replace(/\./g, "").replace(",", ".");
                        const n = Number(s);
                        return Number.isFinite(n) ? n : "";
                    }

                    // Si hay punto:
                    const dotCount = (s.match(/\./g) || []).length;

                    // Un solo punto => asumimos decimal (backend): 1233.00
                    if (dotCount === 1) {
                        const n = Number(s);
                        return Number.isFinite(n) ? n : "";
                    }

                    // Varios puntos => asumimos miles: 1.234.567
                    if (dotCount > 1) {
                        s = s.replace(/\./g, "");
                        const n = Number(s);
                        return Number.isFinite(n) ? n : "";
                    }

                    // Sin separadores
                    const n = Number(s);
                    return Number.isFinite(n) ? n : "";
                };

                // =========================
                // ✅ SP: siempre 5 registros Id "0001".."0005"
                // =========================
                const SP_LEN = 5;
                const SP_START = 1; // empieza en 0001
                const pad4 = (n) => String(n).padStart(4, "0"); // 1 => "0001"

                // backend puede traer Id como "0001" o 1 → normalizo a "0001"
                const normalizeId4 = (v) => {
                    if (v == null) return null;
                    const n = Number(String(v).trim());
                    if (!Number.isFinite(n)) return null;
                    if (n < SP_START || n >= SP_START + SP_LEN) return null; // 1..5
                    return pad4(n);
                };

                const makeEmptySPWithId = (id4) => ({
                    Id: id4, // "0001".."0005"
                    ...emptySPRow()
                });

                // arma pack final ordenado 0001..0005 y ubica lo que venga por Id
                const buildSPPack = (aSPRaw) => {
                    const pack = Array.from({ length: SP_LEN }, (_, i) =>
                        makeEmptySPWithId(pad4(SP_START + i))
                    );

                    const arr = Array.isArray(aSPRaw) ? aSPRaw : [];
                    for (const it of arr) {
                        const id4 = normalizeId4(it?.Id);
                        if (!id4) continue;

                        const idx = Number(id4) - SP_START; // "0001"->0, "0005"->4

                        pack[idx] = {
                            ...pack[idx],
                            ...it,
                            Id: id4, // fuerzo formato final

                            // 🔥 FIX: ambos numéricos normalizados
                            RemuMensual: normalizeMoney(it?.RemuMensual),
                            Premio: normalizeMoney(it?.Premio)
                        };
                    }

                    return pack;
                };

                const oView = this.getView();
                let fromRecalcula = true;

                if (typeof vSource === "boolean") {
                    fromRecalcula = vSource;
                }
                if (fromRecalcula) {
                    ModelHelper.getModel(oView, "premioModel").setData({ "Premio": "" });
                }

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

                const aFiltersAutoActual = [
                    new Filter("Bukrs", FilterOperator.EQ, sSociety)
                ];
                if (sFechaDesde) {
                    aFiltersAutoActual.push(new Filter("Fechausodesde", FilterOperator.GE, "2024-01-01"));
                }
                if (sFechaHasta) {
                    aFiltersAutoActual.push(new Filter("Fechausohasta", FilterOperator.LE, "9999-12-31"));
                }
                if (sFechaDesde) {
                    aFiltersAutoActual.push(new Filter("Fechaobsdesde", FilterOperator.GE, sFechaDesde));
                }
                if (sFechaHasta) {
                    aFiltersAutoActual.push(new Filter("Fechaobshasta", FilterOperator.LE, sFechaHasta));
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
                            success: (oData) => {
                                if (oData.results && oData.results.length > 0) {
                                    resolve(oData.results);
                                } else {
                                    // Si no hay resultados, leer desde CuadroTarifAutoSet
                                    oDataModel.read("/CuadroTarifAutoSet", {
                                        filters: aFiltersAutoActual,
                                        success: (oDataAlt) => resolve(oDataAlt.results),
                                        error: reject
                                    });
                                }
                            },
                            error: reject
                        });
                    });

                    const pCuadroTarifSP = new Promise((resolve, reject) => {
                        oDataModel.read("/RemunAdicionalSet", {
                            filters: aFiltersEquipAdic,
                            success: (oData) => {
                                const results = (oData.results || []).map(r => ({
                                    ...r,
                                    Flagpremia: r.Flagpremia === "X"
                                }));
                                resolve(results);
                            },
                            error: reject
                        });
                    });

                    // Esperar todas las promesas
                    let [aIngresos, aAuto, aSPRaw] = await Promise.all([pIngresos, pCuadroTarifAuto, pCuadroTarifSP]);

                    // ✅ si Remunera == false => ValorMes = 0
                    aAuto = (aAuto || []).map((it) => {
                        const bRemunera = normBool(it.Remuneracion);
                        return {
                            ...it,
                            ValorMes: bRemunera ? it.ValorMes : 0
                        };
                    });
                    aIngresos = (aIngresos || []).map(it => ({
                        ...it,

                        ValorCf: it?.ValorCf !== undefined && it?.ValorCf !== null
                            ? Number(normalizeMoney(it.ValorCf).toFixed(5))
                            : ""
                    }));


                    // ✅ SP FINAL: 5 filas 0001..0005, ubicar por Id, completar faltantes
                    const aSP = buildSPPack(aSPRaw);

                    let totalRemNeta = 0;
                    let totalRemNetaAuto = 0;
                    let totalAdicSp = 0;
                    let totalSTDT = 0;
                    let totalTIBA = 0;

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

                        totalAdicSp = aSP.reduce((sum, item) => sum + parseFloat(item.RemuMensual || 0), 0);
                    }

                    if (sSociety === "100") {
                        ModelHelper.getModel(oView, "IngresosEquipos").setData(aIngresos);
                        ModelHelper.getModel(oView, "EquiposEspeciales").setData(aAuto);
                        ModelHelper.getModel(oView, "spModel").setData(aSP);

                        totalRemNeta = aIngresos.reduce((sum, item) => sum + parseFloat(item.RemNeta || 0), 0);
                        totalRemNetaAuto = aAuto.reduce((sum, item) => sum + parseFloat(item.ValorMes || 0), 0);
                        totalAdicSp = aSP.reduce((sum, item) => sum + parseFloat(item.RemuMensual || 0), 0);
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
                        oTotalesData.remTotal = totalRemNeta;
                    }

                    oTotalesData.remTotalSTDT = totalSTDT;
                    oTotalesData.remTotalTIBA = totalTIBA;

                    oTotalesModel.setData(oTotalesData);

                } catch (error) {
                    sap.m.MessageBox.error("Ocurrió un error al cargar los datos.");
                    console.error(error);
                } finally {
                    sap.ui.core.BusyIndicator.hide();
                    this.rebuildAggModels();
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
            onExportEquiposEspeciales: function () {
                ExportHelper.onExportEquiposEspeciales(this.getView());
            },
            onExportResumenEquiposEspeciales: function () {
                ExportHelper.onExportResumenEquiposEspeciales(this.getView());
            },
            onExportEquiposEspecialesAdic: function () {
                ExportHelper.onExportEquiposEspecialesAdic(this.getView());
            },
            onExportIngresosEquipos: function () {
                ExportHelper.onExportIngresosEquipos(this.getView());
            },
            onExportIngBrutoSTDT: function () {
                ExportHelper.onExportIngBrutoSTDT(this.getView());
            },
            onExportPerdidaSTDT: function () {
                ExportHelper.onExportPerdidaSTDT(this.getView());
            },
            onExportIngNetosSTDT: function () {
                ExportHelper.onExportIngNetosSTDT(this.getView());
            },
            onExportIngresosEquiposTIBA: function () {
                ExportHelper.onExportIngresosEquiposTIBA(this.getView());
            },
            onExportIngBrutoTIBA: function () {
                ExportHelper.onExportIngBrutoTIBA(this.getView());
            },
            onExportPerdidaTIBA: function () {
                ExportHelper.onExportPerdidaTIBA(this.getView());
            },
            onExportIngNetosTIBA: function () {
                ExportHelper.onExportIngNetosTIBA(this.getView());
            },
            onExportResumenIngBrutoEquipos: function () {
                ExportHelper.onExportResumenIngBrutoEquipos(this.getView());
            },
            onExportResumenRemuEquipos: function () {
                ExportHelper.onExportResumenRemuEquipos(this.getView());
            },
            onExportResumenIngNetoEquipos: function () {
                ExportHelper.onExportResumenIngNetoEquipos(this.getView());
            },
            onExportarTodo: function () {
                const empresa = ModelHelper.getModel(this.getView(), "Empresa").getProperty("/selectedSociety")
                if (empresa === "100") {
                    ExportHelper.exportarTodoTR(this.getView());
                } else {
                    ExportHelper.exportarTodoTB(this.getView());
                }
            },
            calcularPremios: function (vSource) {
                const oView = this.getView();

                // vSource puede ser:
                //  - event
                //  - string/number (valor directo)
                //  - undefined (lo tomo del modelo premioModel>/Premio)
                let sRaw;

                if (typeof vSource === "string" || typeof vSource === "number") {
                    sRaw = String(vSource);
                } else if (vSource && typeof vSource.getSource === "function") {
                    // si viene del change, ya está en el modelo; igual tomamos value por compatibilidad
                    const oSrc = vSource.getSource();
                    sRaw = (oSrc && typeof oSrc.getValue === "function") ? oSrc.getValue() : undefined;
                }

                if (sRaw == null || sRaw === "") {
                    sRaw = oView.getModel("premioModel")?.getProperty("/Premio") || "";
                }

                // ======== resto de tu lógica tal cual ==========
                const toNumber = (v) => {
                    if (v == null) return 0;
                    if (typeof v === "number") return isNaN(v) ? 0 : v;

                    const s = String(v).trim();
                    if (!s) return 0;

                    if (s.includes(",")) {
                        const n = parseFloat(s.replace(/\./g, "").replace(",", "."));
                        return isNaN(n) ? 0 : n;
                    }

                    const n = parseFloat(s);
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

                const baseIng = aIng.filter(it => it.CalculoPremio === 'X').reduce((acc, it) => acc + toNumber(it.RemNeta), 0);
                const baseTiba = aTiba.filter(it => it.CalculoPremio === 'X').reduce((acc, it) => acc + toNumber(it.RemNeta), 0);
                const baseEsp = aEsp.filter(it => it.CalculoPremio === 'X').reduce((acc, it) => acc + toNumber(it.ValorMes), 0);
                const baseAdicEsp = aAdicEsp.filter(it => it.CalculoPremio === true).reduce((acc, it) => acc + toNumber(it.RemuMensual), 0);

                const totalRem = baseIng + baseEsp + baseAdicEsp; // (si querés sumar Tiba, sumalo acá)

                if (totalRem <= 0) {
                    sap.m.MessageToast.show("No hay ítems seleccionados con CheckPremio para distribuir.");
                    return;
                }

                const asignarPremio = (arr, getBase) => {
                    arr.forEach(it => {
                        const calculo = it?.CalculoPremio === "X" || it?.Flagpremia ? "X" : "";

                        if (calculo === 'X' || calculo === true) {
                            const base = toNumber(getBase(it));
                            const porcentaje = base / totalRem;
                            const valor = porcentaje * premioTotal;
                            it.Premio = Number(valor.toFixed(5));
                        } else {
                            it.Premio = 0;
                        }
                    });
                };

                asignarPremio(aIng, it => it.RemNeta);
                // asignarPremio(aTiba, it => it.RemNeta);
                asignarPremio(aEsp, it => it.ValorMes);
                asignarPremio(aAdicEsp, it => it.RemuMensual);

                mIng?.refresh(true);
                mTiba?.refresh(true);
                mEsp?.refresh(true);
                mAdicEsp?.refresh(true);

                this.rebuildAggModels();
            },

            onCheckRecalcularPremio: function () {
                this.calcularPremios();
            },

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

                // 👉 Limitar a 2 decimales (redondeando si hace falta)
                if (fracPart) {
                    const rounded = Math.round(Number("0." + fracPart) * 100); // redondear a 2 decimales
                    fracPart = String(rounded).padStart(2, "0");
                }

                // 👉 Insertar separador de miles con punto
                intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

                // 👉 Retornar con coma decimal
                return sign + intPart + (fracPart ? "," + fracPart : ",00");
            },
            formatTarifa: function (sValue) {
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

                // 👉 Limitar a 2 decimales (redondeando si hace falta)
                if (fracPart) {
                    const rounded = Math.round(Number("0." + fracPart) * 100); // redondear a 2 decimales
                    fracPart = String(rounded).padStart(5, "0");
                }

                // 👉 Insertar separador de miles con punto
                intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

                // 👉 Retornar con coma decimal
                return sign + intPart + (fracPart ? "," + fracPart : ",00");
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
                addContains("Observaciones", data?.Observ);
                addContains("Descripcion",data.Descripcion)
                  
                // Tensión
                addNumEqElseContains("Tension", data?.Tension);

                // Región (si pasa a multi, reemplazá por addMultiEq)
                if (data?.Region) addEquals("Region", data.Region);

                this._applyFiltersToAllTables(filters);
                oDialog.close();
            },

            onEquiposTableFilter: function (oEvent) {
                oEvent.preventDefault();

                var oTable = oEvent.getSource();
                var oColumn = oEvent.getParameter("column");
                var sValue = oEvent.getParameter("value");

                oColumn.setFilterValue(sValue);
                oColumn.setFiltered(!!sValue);

                var aFilters = [];
                oTable.getColumns().forEach(function (col) {
                    var sVal = col.getFilterValue();
                    if (sVal) {
                        aFilters.push(new sap.ui.model.Filter(
                            col.getFilterProperty(),
                            sap.ui.model.FilterOperator.Contains,
                            sVal
                        ));
                    }
                });

                var oBinding = oTable.getBinding("rows");
                if (oBinding) {
                    oBinding.filter(aFilters, sap.ui.model.FilterType.Control);
                }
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

                const add5 = (a, b) => parseFloat(((a || 0) + (b || 0)).toFixed(5));

                const pickValue = (row) => {
                    if (typeof valueSelector === "function") return toNumber(valueSelector(row));
                    return toNumber(row?.[sumField]);
                };

                const bucketOf = (tipo) => {
                    const t = normalize(tipo);
                    if (t.includes("CON")) return "Conexiones";
                    if (t.startsWith("TRA") || t.includes("TRANSF")) return "Transf";
                    if (t.includes("LIN") || t.includes("LINEA") || t.includes("RAM")) return "Trans";
                    if (t.includes("SHU") || t.includes("SIN") || t.includes("SER") || t.includes("REC")) return "Reactivo";
                    return "sinTipoEquipo";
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
                } catch (e) { /* fallback */ }
                const isSoc300 = String(sociedad) === "300";

                // ===== obtener modelos de entrada =====
                const inM_STDT = this.getView().getModel(inModel);               // STDT
                const inM_TIBA = isSoc300 ? this.getView().getModel("IngresosEquiposTIBA") : null;
                const inM_EE = !isSoc300 ? this.getView().getModel("EquiposEspeciales") : null; // <- NUEVO (input directo)

                // ===== Premio: activo cuando el modelo de salida es ResumenIngNeto o IngNeto
                const needPremio = outModelBase === "ResumenIngNeto" || outModelBase === "IngNeto";

                const getRows = (model) => {
                    if (!model) return [];
                    try {
                        const raw = (typeof model.getData === "function") ? model.getData() : model.getProperty("/");
                        return asArray(raw);
                    } catch (e) {
                        return [];
                    }
                };

                // si no existe ninguno, publicar vacíos y salir
                if (!inM_STDT && !inM_TIBA && (!inM_EE || isSoc300)) {
                    if (isSoc300) {
                        publish(`${outModelBase}TIBA`, []);
                        publish(`${outModelBase}STDT`, []);
                        const zeros = needPremio
                            ? {
                                totalTransf: 0,
                                totalReactivo: 0,
                                totalTrans: 0,
                                totalConexiones: 0,
                                totalNemo: 0,
                                totalPremio: 0,
                                totalSupervision: 0
                            }
                            : {
                                totalTransf: 0,
                                totalReactivo: 0,
                                totalTrans: 0,
                                totalConexiones: 0,
                                totalNemo: 0,
                                totalSupervision: 0
                            };
                        publish(`${outModelBase}TIBAGrandTotals`, [zeros]);
                        publish(`${outModelBase}STDTGrandTotals`, [zeros]);
                    } else {
                        publish(outModelBase, []);
                        const zeros = needPremio
                            ? {
                                totalTransf: 0,
                                totalReactivo: 0,
                                totalTrans: 0,
                                totalConexiones: 0,
                                totalNemo: 0,
                                totalPremio: 0,
                                totalSupervision: 0
                            }
                            : {
                                totalTransf: 0,
                                totalReactivo: 0,
                                totalTrans: 0,
                                totalConexiones: 0,
                                totalNemo: 0,
                                totalSupervision: 0
                            };
                        publish(`${outModelBase}GrandTotals`, [zeros]);
                        publish("EquiposEspecialesGrandTotals", [{ ValorMesTotal: 0, PremioTotal: 0, TotalGeneral: 0 }]);
                    }
                    return [];
                }

                // Cargar filas
                const rowsSTDT = getRows(inM_STDT);
                const rowsTIBA = isSoc300 ? getRows(inM_TIBA) : [];
                const rowsAll = isSoc300 ? rowsSTDT.concat(rowsTIBA) : rowsSTDT;

                // ===== helpers extra para TIBA (Ubicacion) =====
                const getUbi = (r) => String(r?.Ubicacion ?? r?.ubicacion ?? "").trim();

                const buildPremioMapByKey = (rows, keyFn) => {
                    const map = new Map();
                    for (const r of rows || []) {
                        const k = keyFn(r);
                        const premio = toNumber(r?.Premio);
                        map.set(k, add5(map.get(k) || 0, premio));
                    }
                    return map;
                };

                const buildPremioMapFromIngresos = (rows) => {
                    const map = new Map();
                    for (const r of rows || []) {
                        const nemo = String(r?.Nemo ?? "").trim() || "---";
                        const premio = toNumber(r?.Premio);
                        map.set(nemo, add5(map.get(nemo) || 0, premio));
                    }
                    return map;
                };

                const premioMapSTDT = needPremio ? buildPremioMapFromIngresos(rowsSTDT) : null;

                // TIBA: clave compuesta "NEMO|UBI"
                const premioMapTIBA = (needPremio && isSoc300)
                    ? buildPremioMapByKey(rowsTIBA, (r) => {
                        const nemo = String(r?.Nemo ?? "").trim() || "---";
                        const ubi = getUbi(r) || "";
                        return `${nemo}|${ubi}`;
                    })
                    : null;

                // ===== builders de resumen =====
                const buildSummary = (inputRows, premioMapForScope) => {
                    const agg = new Map();
                    for (const r of inputRows || []) {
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
                                totalConexiones: 0,
                                totalNemo: 0,
                                totalPremio: 0,
                                totalSupervision: 0   // 👈 NUEVO
                            });
                        }
                        const node = agg.get(nemo);
                        if (bucket === "Transf") node.totalTransf = add5(node.totalTransf, val);
                        if (bucket === "Reactivo") node.totalReactivo = add5(node.totalReactivo, val);
                        if (bucket === "Trans") node.totalTrans = add5(node.totalTrans, val);
                        if (bucket === "Conexiones") node.totalConexiones = add5(node.totalConexiones, val);

                        // 👇 Acumula Supervision por Nemo
                        node.totalSupervision = add5(node.totalSupervision, toNumber(r?.Supervision));
                    }

                    const arr = Array.from(agg.values()).map(n => {
                        const totalNemo = parseFloat(((n.totalTransf || 0) + (n.totalReactivo || 0) + (n.totalTrans || 0) + (n.totalConexiones || 0)).toFixed(5));
                        if (needPremio) {
                            const premio = toNumber(premioMapForScope?.get(n.Nemo));
                            return { ...n, totalNemo, totalPremio: premio };
                        }
                        return { ...n, totalNemo };
                    });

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
                        totalConexiones: add5(acc.totalConexiones, n.totalConexiones),
                        totalNemo: add5(acc.totalNemo, n.totalNemo),
                        totalSupervision: add5(acc.totalSupervision, n.totalSupervision || 0),
                        ...(needPremio ? { totalPremio: add5(acc.totalPremio || 0, n.totalPremio || 0) } : {})
                    }), needPremio
                        ? {
                            totalTransf: 0,
                            totalReactivo: 0,
                            totalTrans: 0,
                            totalConexiones: 0,
                            totalNemo: 0,
                            totalPremio: 0,
                            totalSupervision: 0
                        }
                        : {
                            totalTransf: 0,
                            totalReactivo: 0,
                            totalTrans: 0,
                            totalConexiones: 0,
                            totalNemo: 0,
                            totalSupervision: 0
                        });

                    return { summary: arr, only, grandTotals };
                };

                const buildSummaryWithUbicacion = (inputRows, premioMapForScope) => {
                    const agg = new Map(); // key: Nemo|Ubicacion
                    for (const r of inputRows || []) {
                        const nemo = String(r?.Nemo ?? "").trim() || "---";
                        const ubi = String(r?.Ubicacion ?? r?.ubicacion ?? "").trim();
                        const key = `${nemo}|${ubi}`;
                        const bucket = bucketOf(r?.Tipoequipo ?? r?.tipoEquipo ?? r?.TipoEquipo);
                        if (!bucket) continue;
                        const val = pickValue(r) || 0;

                        if (!agg.has(key)) {
                            agg.set(key, {
                                Nemo: nemo,
                                Ubicacion: ubi,
                                totalTransf: 0,
                                totalReactivo: 0,
                                totalTrans: 0,
                                totalConexiones: 0,
                                totalNemo: 0,
                                totalPremio: 0,
                                totalSupervision: 0   // 👈 NUEVO
                            });
                        }
                        const node = agg.get(key);
                        if (bucket === "Transf") node.totalTransf = add5(node.totalTransf, val);
                        if (bucket === "Reactivo") node.totalReactivo = add5(node.totalReactivo, val);
                        if (bucket === "Trans") node.totalTrans = add5(node.totalTrans, val);
                        if (bucket === "Conexiones") node.totalConexiones = add5(node.totalConexiones, val);

                        // 👇 Acumula Supervision por Nemo+Ubicación
                        node.totalSupervision = add5(node.totalSupervision, toNumber(r?.Supervision));
                    }

                    const arr = Array.from(agg.values()).map(n => {
                        const totalNemo = parseFloat(((n.totalTransf || 0) + (n.totalReactivo || 0) + (n.totalTrans || 0) + (n.totalConexiones || 0)).toFixed(5));
                        if (needPremio) {
                            const premio = toNumber(premioMapForScope?.get(`${n.Nemo}|${n.Ubicacion}`));
                            return { ...n, totalNemo, totalPremio: premio };
                        }
                        return { ...n, totalNemo };
                    });

                    arr.sort((a, b) => {
                        const ak = normalize(a.Nemo), bk = normalize(b.Nemo);
                        const ai = orderMap.has(ak) ? orderMap.get(ak) : Infinity;
                        const bi = orderMap.has(bk) ? orderMap.get(bk) : Infinity;
                        if (ai !== bi) return ai - bi;
                        return String(a.Ubicacion || "").localeCompare(String(b.Ubicacion || ""), undefined, { numeric: true });
                    });

                    const only = (field) => arr.map(({ Nemo, Ubicacion, [field]: v }) => ({ Nemo, Ubicacion, [field]: v }));

                    const grandTotals = arr.reduce((acc, n) => ({
                        totalTransf: add5(acc.totalTransf, n.totalTransf),
                        totalReactivo: add5(acc.totalReactivo, n.totalReactivo),
                        totalTrans: add5(acc.totalTrans, n.totalTrans),
                        totalConexiones: add5(acc.totalConexiones, n.totalConexiones),
                        totalNemo: add5(acc.totalNemo, n.totalNemo),
                        totalSupervision: add5(acc.totalSupervision, n.totalSupervision || 0),
                        ...(needPremio ? { totalPremio: add5(acc.totalPremio || 0, n.totalPremio || 0) } : {})
                    }), needPremio
                        ? {
                            totalTransf: 0,
                            totalReactivo: 0,
                            totalTrans: 0,
                            totalConexiones: 0,
                            totalNemo: 0,
                            totalPremio: 0,
                            totalSupervision: 0
                        }
                        : {
                            totalTransf: 0,
                            totalReactivo: 0,
                            totalTrans: 0,
                            totalConexiones: 0,
                            totalNemo: 0,
                            totalSupervision: 0
                        });

                    return { summary: arr, only, grandTotals };
                };

                // ===== publicar =====
                if (isSoc300) {
                    const { summary: sTIBA, only: onlyTIBA, grandTotals: gTIBA } =
                        buildSummaryWithUbicacion(rowsTIBA, needPremio ? premioMapTIBA : undefined);

                    const { summary: sSTDT, only: onlySTDT, grandTotals: gSTDT } =
                        buildSummary(rowsSTDT, needPremio ? premioMapSTDT : undefined);

                    publish(`${outModelBase}TIBA`, sTIBA);
                    publish(`${outModelBase}TIBAGrandTotals`, [gTIBA]);

                    publish(`${outModelBase}STDT`, sSTDT);
                    publish(`${outModelBase}STDTGrandTotals`, [gSTDT]);

                    if (exposeBreakdowns) {
                        publish(`${outModelBase}TIBATransf`, onlyTIBA("totalTransf"));
                        publish(`${outModelBase}TIBAReactivo`, onlyTIBA("totalReactivo"));
                        publish(`${outModelBase}TIBATrans`, onlyTIBA("totalTrans"));
                        publish(`${outModelBase}TIBAConexiones`, onlyTIBA("totalConexiones"));
                        publish(`${outModelBase}TIBATotal`, onlyTIBA("totalNemo"));
                        publish(`${outModelBase}TIBASupervision`, onlyTIBA("totalSupervision"));

                        publish(`${outModelBase}STDTTransf`, onlySTDT("totalTransf"));
                        publish(`${outModelBase}STDTReactivo`, onlySTDT("totalReactivo"));
                        publish(`${outModelBase}STDTTrans`, onlySTDT("totalTrans"));
                        publish(`${outModelBase}STDTConexiones`, onlySTDT("totalConexiones"));
                        publish(`${outModelBase}STDTTotal`, onlySTDT("totalNemo"));
                        publish(`${outModelBase}STDTSupervision`, onlySTDT("totalSupervision"));
                    }

                    return { TIBA: sTIBA, STDT: sSTDT };

                } else {
                    // ===== empresa ≠ 300: Resumen por Nemo (como siempre) =====
                    const { summary, only, grandTotals } =
                        buildSummary(rowsAll, needPremio ? buildPremioMapFromIngresos(rowsAll) : undefined);

                    publish(outModelBase, summary);
                    publish(`${outModelBase}GrandTotals`, [grandTotals]);

                    if (exposeBreakdowns) {
                        publish(`${outModelBase}Transf`, only("totalTransf"));
                        publish(`${outModelBase}Reactivo`, only("totalReactivo"));
                        publish(`${outModelBase}Trans`, only("totalTrans"));
                        publish(`${outModelBase}Conexiones`, only("totalConexiones"));
                        publish(`${outModelBase}Total`, only("totalNemo"));
                        publish(`${outModelBase}Supervision`, only("totalSupervision"));
                    }

                    // ===== NUEVO: EquiposEspeciales como INPUT directo del modelo de la vista =====
                    const rowsEE = getRows(inM_EE);

                    // Totales de EquiposEspeciales (ValorMes + Premio)
                    const totalsEE = (rowsEE || []).reduce((a, r) => ({
                        ValorMesTotal: add5(a.ValorMesTotal || 0, toNumber(r?.ValorMes)),
                        PremioTotal: add5(a.PremioTotal || 0, toNumber(r?.Premio)),
                        get TotalGeneral() { return parseFloat(((this.ValorMesTotal || 0) + (this.PremioTotal || 0)).toFixed(5)); }
                    }), { ValorMesTotal: 0, PremioTotal: 0 });

                    publish("EquiposEspecialesGrandTotals", [totalsEE]);

                    return summary;
                }
            },


            // _buildAggregatesFromIngresosEquipos: function ({
            //     sumField = "RemBruta",
            //     valueSelector = null,
            //     inModel = "IngresosEquipos",   // STDT
            //     outModelBase = "ResumenIng",
            //     exposeBreakdowns = false
            // } = {}) {
            //     const JSONModel = sap.ui.model.json.JSONModel;

            //     // ===== helpers =====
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

            //     const add5 = (a, b) => parseFloat(((a || 0) + (b || 0)).toFixed(5));

            //     const pickValue = (row) => {
            //         if (typeof valueSelector === "function") return toNumber(valueSelector(row));
            //         return toNumber(row?.[sumField]);
            //     };

            //     const bucketOf = (tipo) => {
            //         const t = normalize(tipo);
            //         if (t.includes("CON")) return "Conexiones";
            //         if (t.startsWith("TRA") || t.includes("TRANSF")) return "Transf";
            //         if (t.includes("LIN") || t.includes("LINEA") || t.includes("RAM")) return "Trans";
            //         if (t.includes("SHU") || t.includes("SIN") || t.includes("SER") || t.includes("REC")) return "Reactivo";
            //         return "sinTipoEquipo";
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
            //     } catch (e) { /* fallback */ }
            //     const isSoc300 = String(sociedad) === "300";

            //     // ===== obtener modelos de entrada =====
            //     const inM_STDT = this.getView().getModel(inModel);               // STDT
            //     const inM_TIBA = isSoc300 ? this.getView().getModel("IngresosEquiposTIBA") : null;
            //     const inM_EE = !isSoc300 ? this.getView().getModel("EquiposEspeciales") : null; // <- NUEVO (input directo)

            //     // ===== Premio: activo cuando el modelo de salida es ResumenIngNeto o IngNeto
            //     const needPremio = outModelBase === "ResumenIngNeto" || outModelBase === "IngNeto";

            //     const getRows = (model) => {
            //         if (!model) return [];
            //         try {
            //             const raw = (typeof model.getData === "function") ? model.getData() : model.getProperty("/");
            //             return asArray(raw);
            //         } catch (e) {
            //             return [];
            //         }
            //     };

            //     // si no existe ninguno, publicar vacíos y salir
            //     if (!inM_STDT && !inM_TIBA && (!inM_EE || isSoc300)) {
            //         if (isSoc300) {
            //             publish(`${outModelBase}TIBA`, []);
            //             publish(`${outModelBase}STDT`, []);
            //             const zeros = needPremio
            //                 ? { totalTransf: 0, totalReactivo: 0, totalTrans: 0, totalConexiones: 0, totalNemo: 0, totalPremio: 0 }
            //                 : { totalTransf: 0, totalReactivo: 0, totalTrans: 0, totalConexiones: 0, totalNemo: 0 };
            //             publish(`${outModelBase}TIBAGrandTotals`, [zeros]);
            //             publish(`${outModelBase}STDTGrandTotals`, [zeros]);
            //         } else {
            //             publish(outModelBase, []);
            //             const zeros = needPremio
            //                 ? { totalTransf: 0, totalReactivo: 0, totalTrans: 0, totalConexiones: 0, totalNemo: 0, totalPremio: 0 }
            //                 : { totalTransf: 0, totalReactivo: 0, totalTrans: 0, totalConexiones: 0, totalNemo: 0 };
            //             publish(`${outModelBase}GrandTotals`, [zeros]);
            //             publish("EquiposEspecialesGrandTotals", [{ ValorMesTotal: 0, PremioTotal: 0, TotalGeneral: 0 }]);
            //         }
            //         return [];
            //     }

            //     // Cargar filas
            //     const rowsSTDT = getRows(inM_STDT);
            //     const rowsTIBA = isSoc300 ? getRows(inM_TIBA) : [];
            //     const rowsAll = isSoc300 ? rowsSTDT.concat(rowsTIBA) : rowsSTDT;

            //     // ===== helpers extra para TIBA (Ubicacion) =====
            //     const getUbi = (r) => String(r?.Ubicacion ?? r?.ubicacion ?? "").trim();

            //     const buildPremioMapByKey = (rows, keyFn) => {
            //         const map = new Map();
            //         for (const r of rows || []) {
            //             const k = keyFn(r);
            //             const premio = toNumber(r?.Premio);
            //             map.set(k, add5(map.get(k) || 0, premio));
            //         }
            //         return map;
            //     };

            //     const buildPremioMapFromIngresos = (rows) => {
            //         const map = new Map();
            //         for (const r of rows || []) {
            //             const nemo = String(r?.Nemo ?? "").trim() || "---";
            //             const premio = toNumber(r?.Premio);
            //             map.set(nemo, add5(map.get(nemo) || 0, premio));
            //         }
            //         return map;
            //     };

            //     const premioMapSTDT = needPremio ? buildPremioMapFromIngresos(rowsSTDT) : null;

            //     // TIBA: clave compuesta "NEMO|UBI"
            //     const premioMapTIBA = (needPremio && isSoc300)
            //         ? buildPremioMapByKey(rowsTIBA, (r) => {
            //             const nemo = String(r?.Nemo ?? "").trim() || "---";
            //             const ubi = getUbi(r) || "";
            //             return `${nemo}|${ubi}`;
            //         })
            //         : null;

            //     // ===== builders de resumen =====
            //     const buildSummary = (inputRows, premioMapForScope) => {
            //         const agg = new Map();
            //         for (const r of inputRows || []) {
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
            //                     totalConexiones: 0,
            //                     totalNemo: 0,
            //                     totalPremio: 0
            //                 });
            //             }
            //             const node = agg.get(nemo);
            //             if (bucket === "Transf") node.totalTransf = add5(node.totalTransf, val);
            //             if (bucket === "Reactivo") node.totalReactivo = add5(node.totalReactivo, val);
            //             if (bucket === "Trans") node.totalTrans = add5(node.totalTrans, val);
            //             if (bucket === "Conexiones") node.totalConexiones = add5(node.totalConexiones, val);
            //         }

            //         const arr = Array.from(agg.values()).map(n => {
            //             const totalNemo = parseFloat(((n.totalTransf || 0) + (n.totalReactivo || 0) + (n.totalTrans || 0) + (n.totalConexiones || 0)).toFixed(5));
            //             if (needPremio) {
            //                 const premio = toNumber(premioMapForScope?.get(n.Nemo));
            //                 return { ...n, totalNemo, totalPremio: premio };
            //             }
            //             return { ...n, totalNemo };
            //         });

            //         arr.sort((a, b) => {
            //             const ak = normalize(a.Nemo), bk = normalize(b.Nemo);
            //             const ai = orderMap.has(ak) ? orderMap.get(ak) : Infinity;
            //             const bi = orderMap.has(bk) ? orderMap.get(bk) : Infinity;
            //             return (ai !== bi) ? ai - bi : a.Nemo.localeCompare(b.Nemo, undefined, { numeric: true });
            //         });

            //         const only = (field) => arr.map(({ Nemo, [field]: v }) => ({ Nemo, [field]: v }));

            //         const grandTotals = arr.reduce((acc, n) => ({
            //             totalTransf: add5(acc.totalTransf, n.totalTransf),
            //             totalReactivo: add5(acc.totalReactivo, n.totalReactivo),
            //             totalTrans: add5(acc.totalTrans, n.totalTrans),
            //             totalConexiones: add5(acc.totalConexiones, n.totalConexiones),
            //             totalNemo: add5(acc.totalNemo, n.totalNemo),
            //             ...(needPremio ? { totalPremio: add5(acc.totalPremio || 0, n.totalPremio || 0) } : {})
            //         }), needPremio
            //             ? { totalTransf: 0, totalReactivo: 0, totalTrans: 0, totalConexiones: 0, totalNemo: 0, totalPremio: 0 }
            //             : { totalTransf: 0, totalReactivo: 0, totalTrans: 0, totalConexiones: 0, totalNemo: 0 });

            //         return { summary: arr, only, grandTotals };
            //     };

            //     const buildSummaryWithUbicacion = (inputRows, premioMapForScope) => {
            //         const agg = new Map(); // key: Nemo|Ubicacion
            //         for (const r of inputRows || []) {
            //             const nemo = String(r?.Nemo ?? "").trim() || "---";
            //             const ubi = String(r?.Ubicacion ?? r?.ubicacion ?? "").trim();
            //             const key = `${nemo}|${ubi}`;
            //             const bucket = bucketOf(r?.Tipoequipo ?? r?.tipoEquipo ?? r?.TipoEquipo);
            //             if (!bucket) continue;
            //             const val = pickValue(r) || 0;

            //             if (!agg.has(key)) {
            //                 agg.set(key, {
            //                     Nemo: nemo,
            //                     Ubicacion: ubi,
            //                     totalTransf: 0,
            //                     totalReactivo: 0,
            //                     totalTrans: 0,
            //                     totalConexiones: 0,
            //                     totalNemo: 0,
            //                     totalPremio: 0
            //                 });
            //             }
            //             const node = agg.get(key);
            //             if (bucket === "Transf") node.totalTransf = add5(node.totalTransf, val);
            //             if (bucket === "Reactivo") node.totalReactivo = add5(node.totalReactivo, val);
            //             if (bucket === "Trans") node.totalTrans = add5(node.totalTrans, val);
            //             if (bucket === "Conexiones") node.totalConexiones = add5(node.totalConexiones, val);
            //         }

            //         const arr = Array.from(agg.values()).map(n => {
            //             const totalNemo = parseFloat(((n.totalTransf || 0) + (n.totalReactivo || 0) + (n.totalTrans || 0) + (n.totalConexiones || 0)).toFixed(5));
            //             if (needPremio) {
            //                 const premio = toNumber(premioMapForScope?.get(`${n.Nemo}|${n.Ubicacion}`));
            //                 return { ...n, totalNemo, totalPremio: premio };
            //             }
            //             return { ...n, totalNemo };
            //         });

            //         arr.sort((a, b) => {
            //             const ak = normalize(a.Nemo), bk = normalize(b.Nemo);
            //             const ai = orderMap.has(ak) ? orderMap.get(ak) : Infinity;
            //             const bi = orderMap.has(bk) ? orderMap.get(bk) : Infinity;
            //             if (ai !== bi) return ai - bi;
            //             return String(a.Ubicacion || "").localeCompare(String(b.Ubicacion || ""), undefined, { numeric: true });
            //         });

            //         const only = (field) => arr.map(({ Nemo, Ubicacion, [field]: v }) => ({ Nemo, Ubicacion, [field]: v }));

            //         const grandTotals = arr.reduce((acc, n) => ({
            //             totalTransf: add5(acc.totalTransf, n.totalTransf),
            //             totalReactivo: add5(acc.totalReactivo, n.totalReactivo),
            //             totalTrans: add5(acc.totalTrans, n.totalTrans),
            //             totalConexiones: add5(acc.totalConexiones, n.totalConexiones),
            //             totalNemo: add5(acc.totalNemo, n.totalNemo),
            //             ...(needPremio ? { totalPremio: add5(acc.totalPremio || 0, n.totalPremio || 0) } : {})
            //         }), needPremio
            //             ? { totalTransf: 0, totalReactivo: 0, totalTrans: 0, totalConexiones: 0, totalNemo: 0, totalPremio: 0 }
            //             : { totalTransf: 0, totalReactivo: 0, totalTrans: 0, totalConexiones: 0, totalNemo: 0 });

            //         return { summary: arr, only, grandTotals };
            //     };

            //     // ===== publicar =====
            //     if (isSoc300) {
            //         const { summary: sTIBA, only: onlyTIBA, grandTotals: gTIBA } =
            //             buildSummaryWithUbicacion(rowsTIBA, needPremio ? premioMapTIBA : undefined);

            //         const { summary: sSTDT, only: onlySTDT, grandTotals: gSTDT } =
            //             buildSummary(rowsSTDT, needPremio ? premioMapSTDT : undefined);

            //         publish(`${outModelBase}TIBA`, sTIBA);
            //         publish(`${outModelBase}TIBAGrandTotals`, [gTIBA]);

            //         publish(`${outModelBase}STDT`, sSTDT);
            //         publish(`${outModelBase}STDTGrandTotals`, [gSTDT]);

            //         if (exposeBreakdowns) {
            //             publish(`${outModelBase}TIBATransf`, onlyTIBA("totalTransf"));
            //             publish(`${outModelBase}TIBAReactivo`, onlyTIBA("totalReactivo"));
            //             publish(`${outModelBase}TIBATrans`, onlyTIBA("totalTrans"));
            //             publish(`${outModelBase}TIBAConexiones`, onlyTIBA("totalConexiones"));
            //             publish(`${outModelBase}TIBATotal`, onlyTIBA("totalNemo"));

            //             publish(`${outModelBase}STDTTransf`, onlySTDT("totalTransf"));
            //             publish(`${outModelBase}STDTReactivo`, onlySTDT("totalReactivo"));
            //             publish(`${outModelBase}STDTTrans`, onlySTDT("totalTrans"));
            //             publish(`${outModelBase}STDTConexiones`, onlySTDT("totalConexiones"));
            //             publish(`${outModelBase}STDTTotal`, onlySTDT("totalNemo"));
            //         }

            //         return { TIBA: sTIBA, STDT: sSTDT };

            //     } else {
            //         // ===== empresa ≠ 300: Resumen por Nemo (como siempre) =====
            //         const { summary, only, grandTotals } =
            //             buildSummary(rowsAll, needPremio ? buildPremioMapFromIngresos(rowsAll) : undefined);

            //         publish(outModelBase, summary);
            //         publish(`${outModelBase}GrandTotals`, [grandTotals]);

            //         if (exposeBreakdowns) {
            //             publish(`${outModelBase}Transf`, only("totalTransf"));
            //             publish(`${outModelBase}Reactivo`, only("totalReactivo"));
            //             publish(`${outModelBase}Trans`, only("totalTrans"));
            //             publish(`${outModelBase}Conexiones`, only("totalConexiones"));
            //             publish(`${outModelBase}Total`, only("totalNemo"));
            //         }

            //         // ===== NUEVO: EquiposEspeciales como INPUT directo del modelo de la vista =====
            //         const rowsEE = getRows(inM_EE);


            //         // Totales de EquiposEspeciales (ValorMes + Premio)
            //         const totalsEE = (rowsEE || []).reduce((a, r) => ({
            //             ValorMesTotal: add5(a.ValorMesTotal || 0, toNumber(r?.ValorMes)),
            //             PremioTotal: add5(a.PremioTotal || 0, toNumber(r?.Premio)),
            //             get TotalGeneral() { return parseFloat(((this.ValorMesTotal || 0) + (this.PremioTotal || 0)).toFixed(5)); }
            //         }), { ValorMesTotal: 0, PremioTotal: 0 });

            //         publish("EquiposEspecialesGrandTotals", [totalsEE]);

            //         return summary;
            //     }
            // },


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


                const root = this.getView();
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
            onIconTabSelect: function (oEvent) {
                const sKey = oEvent.getParameter("key");
                const oButton = this.byId("btnExportarTodo");
                const oButtonEditar = this.byId("btnEditar")
                const oButtonCerrarEdicion = this.byId("btnCerrarEdicion")

                // Mostrar solo si el tab seleccionado es "Resumen"
                oButton.setVisible(sKey === "resumen");
                oButtonEditar.setVisible(sKey != "resumen")
                oButtonCerrarEdicion.setVisible(sKey != "resumen")
            },
             _updateRangoFechasFromCombos: function () {
  const oView = this.getView();

  const sMes = oView.byId("mesComboBox").getSelectedKey();
  const sAnio = oView.byId("anioComboBox").getSelectedKey();

  const iMes = parseInt(sMes, 10);
  const iAnio = parseInt(sAnio, 10);

  if (isNaN(iMes) || isNaN(iAnio)) return;

  const oDesde = new Date(iAnio, iMes, 1, 0, 0, 0);
  const oHasta = new Date(iAnio, iMes + 1, 0, 23, 59, 59);

  oView.byId("dateDesde").setDateValue(oDesde);
  oView.byId("dateHasta").setDateValue(oHasta);
},

onMesChange: function () {
  this._updateRangoFechasFromCombos();
},

onAnioChange: function () {
  this._updateRangoFechasFromCombos();
},

        });
    });
