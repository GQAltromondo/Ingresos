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
            onEditSavePress: function () {
                const oUi = this.getView().getModel("viewModel");
                const current = !!oUi.getProperty("/editable");
                oUi.setProperty("/editable", !current);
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
                        oDataModel.read("/CuadroTarifSPSet", {
                            filters: aFiltersAutoSP,
                            success: (oData) => resolve(oData.results),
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
                const sFragmentName = sSociety === "100"
                    ? "transener.ingresos.fragments.Transener.FragmentTransener"
                    : sSociety === "300"
                        ? "transener.ingresos.fragments.Transba.FragmentTransba"
                        : null;

                if (sFragmentName) {
                    const oContainer = this.getView().byId("fragmentContainer");
                    oContainer.removeAllItems();
                    Fragment.load({
                        name: sFragmentName,
                        type: "XML",
                        controller: this
                    }).then(function (oFragment) {
                        oContainer.addItem(oFragment);
                    });
                }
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
                const baseIng = aIng.filter(it => it.Codigoequipo != '2RAVL1').reduce((acc, it) => acc + toNumber(it.RemNeta), 0);
                const baseTiba = aTiba.filter(it => it.Codigoequipo != '2RAVL1').reduce((acc, it) => acc + toNumber(it.RemNeta), 0);
                const baseEsp = aEsp.filter(it => it.Codigoequipo != '2RAVL1').reduce((acc, it) => acc + toNumber(it.ValorMes), 0);
                const baseAdicEsp = aAdicEsp.filter(it => it.Codigoequipo != '2RAVL1').reduce((acc, it) => acc + toNumber(it.ValorMes), 0);

                const totalRem = baseIng + baseTiba + baseEsp + baseAdicEsp;

                if (totalRem <= 0) {
                    sap.m.MessageToast.show("No hay ítems seleccionados con CheckPremio para distribuir.");
                    return;
                }

                // Asignar premio sólo a los chequeados. Opcional: poner 0 a los no chequeados.
                const asignarPremio = (arr, getBase) => {
                    arr.forEach(it => {
                        if (it.Codigoequipo != '2RAVL1') {
                            const base = toNumber(getBase(it));
                            const porcentaje = base / totalRem;
                            const valor = porcentaje * premioTotal;
                            it.Premio = Number(valor.toFixed(5)); // número con 5 decimales
                        } else {
                            // Si querés dejar en blanco/0 los no seleccionados:
                            it.Premio = 0;
                        }
                    });
                };

                asignarPremio(aIng, it => it.RemNeta);
                asignarPremio(aTiba, it => it.RemNeta);
                asignarPremio(aEsp, it => it.ValorMes);
                asignarPremio(aAdicEsp, it => it.ValorMes);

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
                const formatDMY = (d) => `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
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
                const formatDMY = (d) => `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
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
                const formatDMY = (d) => `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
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
            }

        });
    });
