// utils/ExportHelper.js
sap.ui.define([
    "sap/ui/export/Spreadsheet",
    "sap/m/MessageToast",
    "transener/ingresos/utils/ModelHelper",
    // Asegurate de tener xlsx.js cargado (ya lo usás en el proyecto)
], function (Spreadsheet, MessageToast, ModelHelper) {
    "use strict";

    // ===== Definiciones de columnas, fijas en el helper =====
    const C = {
        EquiposEspeciales: [
            { label: "NEMO", property: "Nemo", type: "string" },
            { label: "Tipo de Equipo", property: "Codif", type: "string" },
            { label: "Descripción Equipo", property: "Autom", type: "string" },
            { label: "Remuneración Mensual", property: "ValorMes", type: "string" },
            { label: "Premios", property: "Premio", type: "string" },
            { label: "Observaciones", property: "Observaciones", type: "string" }
        ],

        ResumenEquiposEspeciales: [
            { label: "NEMO", property: "Nemo", type: "string" },
            { label: "Tipo de Equipo", property: "Codif", type: "string" },
            { label: "Descripción Equipo", property: "Autom", type: "string" },
            { label: "Remuneración Mensual", property: "ValorMes", type: "string", align: "end" },
            { label: "Premio", property: "Premio", type: "string" },
        ],

        EquiposEspecialesAdic: [
            { label: "NEMO", property: "Nemo", type: "string" },
            { label: "Tipo de Equipo", property: "TipoEquipo", type: "string" },
            { label: "Descripción Equipo", property: "DescEquipo", type: "string" },
            { label: "Remuneración Mensual", property: "RemuMensual", type: "string" },
            { label: "Premios", property: "Premio", type: "string" },
            { label: "Observaciones", property: "Observacion", type: "string" }
        ],

        IngresosEquipos: [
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

            { label: "Valor Cuadro Tarifario", property: "ValorCf", type: "string" },
            { label: "Tiempo de Disp.", property: "TiempoDisp", type: "string" },
            { label: "Tiempo de Indis.", property: "TiempoIndisp", type: "string" },
            { label: "Remuneración Bruta", property: "RemBruta", type: "string" },
            { label: "Remuneración Neta", property: "RemNeta", type: "string" },
            { label: "Pérdida de Remuneración", property: "Perdida", type: "string" },
            { label: "Premio", property: "Premio", type: "string" },
            { label: "Cebe", property: "Cebe", type: "string" },
            { label: "Cuenta Ing. Bruto", property: "CtaIngBruto", type: "string" },
            { label: "Cuenta Perd. Remu.", property: "CtaPerdRem", type: "string" },
            { label: "Cuenta Premio", property: "CtaPremio", type: "string" },
            { label: "Observaciones", property: "Observaciones", type: "string" }
        ],

        ResumenSTDT: [
            { label: "NEMO", property: "Nemo", type: "string" },
            { label: "Capacidad de Transporte", property: "totalTrans", type: "string" },
            { label: "Transformacion", property: "totalTransf", type: "string" },
            { label: "Conexion", property: "totalConexiones", type: "string" },
            { label: "Reactivo", property: "totalReactivo", type: "string" },
            { label: "Total", property: "totalNemo", type: "string" }
        ],

        ResumenSTDTNeto: [
            { label: "NEMO", property: "Nemo", type: "string" },
            { label: "Capacidad de Transporte", property: "totalTrans", type: "string" },
            { label: "Transformacion", property: "totalTransf", type: "string" },
            { label: "Conexion", property: "totalConexiones", type: "string" },
            { label: "Reactivo", property: "totalReactivo", type: "string" },
            { label: "Total", property: "totalNemo", type: "string" },
            { label: "Premio", property: "totalPremio", type: "string" },
            // { label: "Supervision OyM TTII", property: "totalSupervision", type: "string" }
        ],

        ResumenTIBA: [
            { label: "NEMO", property: "Nemo", type: "string" },
            { label: "Estacion Transformadora", property: "Ubicacion", type: "string" },
            { label: "Capacidad de Transporte", property: "totalTrans", type: "string" },
            { label: "Transformacion", property: "totalTransf", type: "string" },
            { label: "Conexion", property: "totalConexiones", type: "string" },
            { label: "Reactivo", property: "totalReactivo", type: "string" },
            { label: "Total", property: "totalNemo", type: "string" }
        ],

        ResumenTIBANeto: [
            { label: "NEMO", property: "Nemo", type: "string" },
            { label: "Estacion Transformadora", property: "Ubicacion", type: "string" },
            { label: "Capacidad de Transporte", property: "totalTrans", type: "string" },
            { label: "Transformacion", property: "totalTransf", type: "string" },
            { label: "Conexion", property: "totalConexiones", type: "string" },
            { label: "Reactivo", property: "totalReactivo", type: "string" },
            { label: "Total", property: "totalNemo", type: "string" },
            { label: "Premio", property: "totalPremio", type: "string" },
            // { label: "Supervision OyM TTII", property: "totalSupervision", type: "string" }
        ],

        Totals: [
            { label: "Total", property: "Nemo", type: "string" },
            { label: "Capacidad de Transporte", property: "totalTrans", type: "string" },
            { label: "Transformacion", property: "totalTransf", type: "string" },
            { label: "Conexion", property: "totalConexiones", type: "string" },
            { label: "Reactivo", property: "totalReactivo", type: "string" },
            { label: "Total", property: "totalNemo", type: "string" }
        ]
    };

    // ===== helpers internos =====
    const _getData = (oView, modelName) => {
        const m = ModelHelper.getModel(oView, modelName);
        return m?.getProperty("/") || [];
    };


    const _ensureData = (aIn) => {
        if (!Array.isArray(aIn) || aIn.length === 0) {
            MessageToast.show("No hay datos para exportar.");
            return null;
        }

        const numericCandidates = [
            "ValorMes", "Premio", "Valor", "Importe", "Total",
            "RemuMensual", "RemBruta", "RemNeta", "ValorCf", "Perdida", "ValorMes",
            "Magnitud","Tension","TiempoDisp","TiempoIndisp",
            // campos de resúmenes / totales
            "totalTrans", "totalTransf", "totalConexiones",
            "totalReactivo", "totalNemo", "totalPremio", "totalSupervision"
        ];

        // 👉 Copia superficial de cada registro (NO tocamos el modelo original)
        const a = aIn.map(obj => ({ ...obj }));

        for (const r of a) {
            for (const key in r) {

                if (!numericCandidates.includes(key)) continue;

                let raw = r[key];
                if (!raw && raw !== 0) continue;

                let s = String(raw).trim();

                // 👉 cantidad de decimales según el campo
                const decimals = key === "ValorCf" ? 5 : 2;

                // 1️⃣ Separar parte entera y decimal
                let intPart = s;
                let decPart = "";

                if (s.includes(".")) {
                    const parts = s.split(".");
                    intPart = parts[0].replace(/\./g, "");
                    decPart = parts[1] || "";
                }

                // 2️⃣ FORZAR cantidad exacta de decimales
                if (decPart.length < decimals) {
                    decPart = decPart.padEnd(decimals, "0");
                } else if (decPart.length > decimals) {
                    decPart = decPart.substring(0, decimals);
                }

                // 3️⃣ Formatear miles SOLO en la parte entera
                intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

                // 4️⃣ Reconstruir valor final
                let formatted = `${intPart},${decPart}`;

                r[key] = formatted;
            }
        }


        return a; // devolvemos la copia formateada, el modelo queda intacto
    };


    const _preTensionAndCuenta = (arr) =>
        arr.map((item) => ({
            ...item,
            Tension: item.Tension ? String(item.Tension).replace(/^0+/, "") : "",
            CtaPremio: "6110104"
        }));

    const _buildSpreadsheet = (columns, data, fileName) => {
        const oSpreadsheet = new Spreadsheet({
            workbook: { columns },
            dataSource: data,
            fileName,
            worker: false
        });
        oSpreadsheet.build().finally(() => oSpreadsheet.destroy());
    };

    // ===== API específica (no genérica): funciones 1:1 =====
    return {
        // -- Equipos Especiales
        onExportEquiposEspeciales(oView) {
            const a = _ensureData(_getData(oView, "EquiposEspeciales"));
            if (!a) return;
            _buildSpreadsheet(C.EquiposEspeciales, a, "EquiposEspeciales.xlsx");
        },

        onExportResumenEquiposEspeciales(oView) {
            const a = _ensureData(_getData(oView, "EquiposEspeciales"));
            if (!a) return;
            _buildSpreadsheet(C.ResumenEquiposEspeciales, a, "ResumenEquiposEspeciales.xlsx");
        },

        onExportEquiposEspecialesAdic(oView) {
            const a = _ensureData(_getData(oView, "spModel"));
            if (!a) return;
            _buildSpreadsheet(C.EquiposEspecialesAdic, a, "EquiposEspecialesAdic.xlsx");
        },

        // -- Ingresos por Equipo (STDT)
        onExportIngresosEquipos(oView) {
            const a = _ensureData(_getData(oView, "IngresosEquipos"));
            if (!a) return;
            _buildSpreadsheet(C.IngresosEquipos, _preTensionAndCuenta(a), "IngresosPorEquipo.xlsx");
        },

        // -- Resúmenes STDT
        onExportIngBrutoSTDT(oView) {
            const a = _ensureData(_getData(oView, "ResumenIngSTDT"));
            if (!a) return;
            _buildSpreadsheet(C.ResumenSTDT, a, "ResumenIngBrutoSTDT.xlsx");
        },

        onExportPerdidaSTDT(oView) {
            const a = _ensureData(_getData(oView, "ResumenPerdidaSTDT"));
            if (!a) return;
            _buildSpreadsheet(C.ResumenSTDT, a, "ResumenPerdidaSTDT.xlsx");
        },

        onExportIngNetosSTDT(oView) {
            const a = _ensureData(_getData(oView, "ResumenIngNetoSTDT"));
            if (!a) return;
            _buildSpreadsheet(C.ResumenSTDT, a, "ResumenIngNetoSTDT.xlsx");
        },

        // -- Ingresos por Equipo (TIBA)
        onExportIngresosEquiposTIBA(oView) {
            const a = _ensureData(_getData(oView, "IngresosEquiposTIBA"));
            if (!a) return;
            _buildSpreadsheet(C.IngresosEquipos, _preTensionAndCuenta(a), "IngresosPorEquipoTIBA.xlsx");
        },

        // -- Resúmenes TIBA
        onExportIngBrutoTIBA(oView) {
            const a = _ensureData(_getData(oView, "ResumenIngTIBA"));
            if (!a) return;
            _buildSpreadsheet(C.ResumenTIBA, a, "ResumenIngBrutoTIBA.xlsx");
        },

        onExportPerdidaTIBA(oView) {
            const a = _ensureData(_getData(oView, "ResumenPerdidaTIBA"));
            if (!a) return;
            _buildSpreadsheet(C.ResumenTIBA, a, "ResumenPerdidaTIBA.xlsx");
        },

        onExportIngNetosTIBA(oView) {
            const a = _ensureData(_getData(oView, "ResumenIngNetoTIBA"));
            if (!a) return;
            _buildSpreadsheet(C.ResumenTIBA, a, "ResumenIngNetoTIBA.xlsx");
        },

        onExportResumenIngBrutoEquipos(oView) {
            const a = _ensureData(_getData(oView, "ResumenIng"));
            if (!a) return;
            _buildSpreadsheet(C.ResumenSTDT, a, "ResumenIngBruto.xlsx");
        },

        onExportResumenRemuEquipos(oView) {
            const a = _ensureData(_getData(oView, "ResumenPerdida"));
            if (!a) return;
            _buildSpreadsheet(C.ResumenSTDT, a, "ResumenPerdida.xlsx");
        },

        onExportResumenIngNetoEquipos(oView) {
            const a = _ensureData(_getData(oView, "ResumenIngNeto"));
            if (!a) return;
            _buildSpreadsheet(C.ResumenSTDTNeto, a, "ResumenIngNeto.xlsx");
        },

        exportarTodoTR: function (oView, opts = { computeTotalsWhenMissing: true }) {
            // === helpers locales (requieren _getData y _ensureData existentes en este helper) ===
            const getRequired = (name) => _ensureData(_getData(oView, name));

            const getOptional = (name) => {
                const a = _getData(oView, name);
                return Array.isArray(a) ? a : [];
            };

            // Igual que getOptional, pero pasando por _ensureData para formatear miles/decimales
            const getOptionalFormatted = (name) => {
                const a = _getData(oView, name);
                if (!Array.isArray(a) || a.length === 0) return [];
                const formatted = _ensureData(a);
                return Array.isArray(formatted) ? formatted : [];
            };

            if (!window.XLSX) {
                sap.m.MessageToast.show("No se encontró XLSX. Asegurate de cargar xlsx.js.");
                return;
            }

            // Columnas de resúmenes (mismas que venís usando)
            const headersResumen = C.ResumenSTDT.map(c => c.label);
            const propsResumen = C.ResumenSTDT.map(c => c.property);
            const headersResumenNeto = C.ResumenSTDTNeto.map(c => c.label);
            const propsResumenNeto = C.ResumenSTDTNeto.map(c => c.property);

            const mapRow = (row, headers, props) => {
                const o = {};
                props.forEach((p, i) => { o[headers[i]] = row[p]; });
                return o;
            };

            const computeTotals = (data, headers, props) => {
                if (!opts.computeTotalsWhenMissing || !Array.isArray(data) || data.length === 0) return null;
                const total = {};
                headers.forEach((h, i) => {
                    if (i === 0) { total[h] = "Total"; return; }
                    const p = props[i];
                    let acc = 0;
                    for (const r of data) {
                        const v = r[p];
                        const n = (typeof v === "number") ? v : Number(String(v).replace(/\./g, "").replace(",", "."));
                        if (Number.isFinite(n)) acc += n;
                    }
                    total[h] = acc;
                });
                return total;
            };

            const appendSectionWithTotals = (ws, title, headers, props, data, grandTotals, startRow) => {
                if (!Array.isArray(data) || data.length === 0) return startRow;
                // Título
                XLSX.utils.sheet_add_aoa(ws, [[title]], { origin: { r: startRow, c: 0 } });
                // Headers
                XLSX.utils.sheet_add_aoa(ws, [headers], { origin: { r: startRow + 1, c: 0 } });
                // Datos
                const mapped = data.map(r => mapRow(r, headers, props));
                XLSX.utils.sheet_add_json(ws, mapped, {
                    header: headers,
                    skipHeader: true,
                    origin: { r: startRow + 2, c: 0 }
                });
                // Dos filas en blanco
                const next = startRow + 2 + mapped.length + 2;

                // Total
                if (Array.isArray(grandTotals) && grandTotals.length > 0) {
                    const gtObj = grandTotals[0] || {};
                    const arr = headers.map((_, idx) => (idx === 0 ? "Total" : gtObj[props[idx]]));
                    XLSX.utils.sheet_add_aoa(ws, [arr], { origin: { r: next, c: 0 } });
                } else {
                    const computed = computeTotals(data, headers, props);
                    if (computed) {
                        XLSX.utils.sheet_add_json(ws, [computed], { header: headers, skipHeader: true, origin: { r: next, c: 0 } });
                    } else {
                        XLSX.utils.sheet_add_aoa(ws, [["Total"]], { origin: { r: next, c: 0 } });
                    }
                }
                return next + 2; // próxima fila libre
            };

            // === helper para “bloques simples” por columnas arbitrarias (sin totales) ===
            const appendSimpleSectionByColumns = (ws, title, columnsDef, data, startRow) => {
                if (!Array.isArray(data) || data.length === 0) return startRow;
                const headers = columnsDef.map(c => c.label);
                const props = columnsDef.map(c => c.property);

                // Título
                XLSX.utils.sheet_add_aoa(ws, [[title]], { origin: { r: startRow, c: 0 } });
                // Headers
                XLSX.utils.sheet_add_aoa(ws, [headers], { origin: { r: startRow + 1, c: 0 } });

                // Datos
                const mapped = data.map(row => {
                    const o = {};
                    props.forEach((p, i) => { o[headers[i]] = row[p]; });
                    return o;
                });

                XLSX.utils.sheet_add_json(ws, mapped, {
                    header: headers,
                    skipHeader: true,
                    origin: { r: startRow + 2, c: 0 }
                });

                return startRow + 2 + mapped.length + 2; // deja 2 filas en blanco
            };

            // === datasets requeridos ===
            const rIng = getRequired("ResumenIng");
            const rPerdida = getRequired("ResumenPerdida");
            const rNeto = getRequired("ResumenIngNeto");
            if (!rIng || !rPerdida || !rNeto) return;

            // === grand totals opcionales (formateados también) ===
            const rIngGT = getOptionalFormatted("ResumenIngGrandTotals");
            const rPerdidaGT = getOptionalFormatted("ResumenPerdidaGrandTotals");
            const rNetoGT = getOptionalFormatted("ResumenIngNetoGrandTotals");

            // === datasets Equipos Especiales (formateados) ===
            const equiposEsp = getOptionalFormatted("EquiposEspeciales"); // mismo que usás en onExportEquiposEspeciales
            const equiposAdic = getOptionalFormatted("spModel");           // mismo que usás en onExportEquiposEspecialesAdic

            // === workbook ===
            const wb = XLSX.utils.book_new();

            // Hoja 1: Resumen Ingresos Brutos
            const wsBruto = XLSX.utils.aoa_to_sheet([[]]);
            appendSectionWithTotals(wsBruto, "Resumen Ingresos Brutos", headersResumen, propsResumen, rIng, rIngGT, 0);
            wsBruto["!cols"] = headersResumen.map(h => ({ wch: Math.max(12, String(h).length) }));
            XLSX.utils.book_append_sheet(wb, wsBruto, "Ing Brutos");

            // Hoja 2: Resumen Pérdida de Remuneración
            const wsPerdida = XLSX.utils.aoa_to_sheet([[]]);
            appendSectionWithTotals(wsPerdida, "Resumen Pérdida de Remuneración", headersResumen, propsResumen, rPerdida, rPerdidaGT, 0);
            wsPerdida["!cols"] = wsBruto["!cols"];
            XLSX.utils.book_append_sheet(wb, wsPerdida, "Pérdida");

            // Hoja 3: Resumen Ingresos Netos
            const wsNeto = XLSX.utils.aoa_to_sheet([[]]);
            appendSectionWithTotals(wsNeto, "Resumen Ingresos Netos", headersResumenNeto, propsResumenNeto, rNeto, rNetoGT, 0);
            wsNeto["!cols"] = wsBruto["!cols"];
            XLSX.utils.book_append_sheet(wb, wsNeto, "Ing Netos");

            // Hoja 4: Equipos Especiales (dos bloques)
            const wsEE = XLSX.utils.aoa_to_sheet([[]]);
            let r = 0;

            // Bloque 1: EquiposEspeciales (usa C.EquiposEspeciales, ya formateado)
            r = appendSimpleSectionByColumns(wsEE, "Equipos Especiales", C.EquiposEspeciales, equiposEsp, r);

            // Ajuste de ancho de columnas según el primer bloque (si hubo datos)
            if (Array.isArray(equiposEsp) && equiposEsp.length > 0) {
                const colsEE = C.EquiposEspeciales.map(c => ({ wch: Math.max(12, String(c.label).length) }));
                wsEE["!cols"] = colsEE;
            }

            // Bloque 2: EquiposEspecialesAdic (usa C.EquiposEspecialesAdic, ya formateado)
            r = appendSimpleSectionByColumns(wsEE, "Equipos Especiales (Adicionales)", C.EquiposEspecialesAdic, equiposAdic, r);

            // Si no hubo primer bloque pero sí el segundo, definimos ancho por el segundo
            if ((!equiposEsp || equiposEsp.length === 0) && Array.isArray(equiposAdic) && equiposAdic.length > 0) {
                const colsAdic = C.EquiposEspecialesAdic.map(c => ({ wch: Math.max(12, String(c.label).length) }));
                wsEE["!cols"] = colsAdic;
            }

            // Solo añadimos la hoja si al menos uno de los dos bloques tiene datos
            if ((equiposEsp && equiposEsp.length) || (equiposAdic && equiposAdic.length)) {
                XLSX.utils.book_append_sheet(wb, wsEE, "Equipos Especiales");
            }

            XLSX.writeFile(wb, "Resumen Transener.xlsx");
        },





        exportarTodoTB: function (oView, opts = { computeTotalsWhenMissing: true }) {
            // ===== Helpers base (espera _getData y _ensureData definidos en este helper) =====
            // Siempre devuelve un array (posiblemente vacío), ya formateado con _ensureData
            const getRequired = (name) => {
                const a = _getData(oView, name);
                if (!Array.isArray(a) || a.length === 0) {
                    return [];
                }
                const formatted = _ensureData(a);
                return Array.isArray(formatted) ? formatted : [];
            };

            const getOptional = (name) => {
                const a = _getData(oView, name);
                return Array.isArray(a) ? a : [];
            };

            // Igual que getOptional pero aplicando _ensureData (para GrandTotals)
            const getOptionalFormatted = (name) => {
                const a = _getData(oView, name);
                if (!Array.isArray(a) || a.length === 0) return [];
                const formatted = _ensureData(a);
                return Array.isArray(formatted) ? formatted : [];
            };

            if (!window.XLSX) {
                sap.m.MessageToast.show("No se encontró XLSX. Asegurate de cargar xlsx.js.");
                return;
            }

            // ===== Columnas de los resúmenes (comunes a todos) =====
            const headersResumen = C.ResumenSTDT.map(c => c.label);
            const propsResumen = C.ResumenSTDT.map(c => c.property);

            const headersResumenNeto = C.ResumenSTDTNeto.map(c => c.label);
            const propsResumenNeto = C.ResumenSTDTNeto.map(c => c.property);

            const headersTIBAResumen = C.ResumenTIBA.map(c => c.label);
            const propsTIBAResumen = C.ResumenTIBA.map(c => c.property);

            const headersTIBAResumenNeto = C.ResumenTIBANeto.map(c => c.label);
            const propsTIBAResumenNeto = C.ResumenTIBANeto.map(c => c.property);

            // Convierte un objeto de datos a una fila (obj) alineada a headers/props
            const mapRow = (row, headers, props) => {
                const o = {};
                props.forEach((p, i) => { o[headers[i]] = row[p]; });
                return o;
            };

            // Suma columnas numéricas del bloque si no hay GrandTotals y está habilitado el cómputo
            const computeTotals = (data, headers, props) => {
                if (!opts.computeTotalsWhenMissing || !Array.isArray(data) || data.length === 0) return null;
                const total = {};
                headers.forEach((h, i) => {
                    if (i === 0) { total[h] = "Total"; return; }
                    const p = props[i];
                    let acc = 0;
                    for (const r of data) {
                        const v = r[p];
                        const n = (typeof v === "number")
                            ? v
                            : Number(String(v).replace(/\./g, "").replace(",", "."));
                        if (Number.isFinite(n)) acc += n;
                    }
                    total[h] = acc;
                });
                return total;
            };

            // Inserta bloque: Título + Headers + Datos + (2 filas vacías) + Fila Total
            const appendSectionWithTotals = (ws, title, headers, props, data, grandTotals, startRow) => {
                if (!Array.isArray(data) || data.length === 0) return startRow;

                // 1) Título
                XLSX.utils.sheet_add_aoa(ws, [[title]], { origin: { r: startRow, c: 0 } });

                // 2) Headers
                XLSX.utils.sheet_add_aoa(ws, [headers], { origin: { r: startRow + 1, c: 0 } });

                // 3) Datos
                const mapped = data.map(r => mapRow(r, headers, props));
                XLSX.utils.sheet_add_json(ws, mapped, {
                    header: headers,
                    skipHeader: true,
                    origin: { r: startRow + 2, c: 0 }
                });

                // 4) Dos filas en blanco
                let next = startRow + 2 + mapped.length + 2;

                // 5) Fila "Total"
                if (Array.isArray(grandTotals) && grandTotals.length > 0) {
                    const gtObj = grandTotals[0] || {};
                    // Aseguramos "Total" en primera columna
                    const arr = headers.map((_, idx) => {
                        if (idx === 0) return "Total";
                        const prop = props[idx];
                        return gtObj[prop];
                    });
                    XLSX.utils.sheet_add_aoa(ws, [arr], { origin: { r: next, c: 0 } });
                } else {
                    const computed = computeTotals(data, headers, props);
                    if (computed) {
                        XLSX.utils.sheet_add_json(ws, [computed], {
                            header: headers,
                            skipHeader: true,
                            origin: { r: next, c: 0 }
                        });
                    } else {
                        // si no hay GT ni queremos calcular, al menos escribimos el label Total
                        const onlyLabel = ["Total"];
                        XLSX.utils.sheet_add_aoa(ws, [onlyLabel], { origin: { r: next, c: 0 } });
                    }
                }

                // 6) Próxima fila libre (+1 por el total, +1 de separación)
                return next + 2;
            };

            // ===== Datasets requeridos (pero si alguno viene vacío, NO se corta la export) =====
            const stdtBruto = getRequired("ResumenIngSTDT");
            const stdtPerdida = getRequired("ResumenPerdidaSTDT");
            const stdtNeto = getRequired("ResumenIngNetoSTDT");

            const tibaBruto = getRequired("ResumenIngTIBA");
            const tibaPerdida = getRequired("ResumenPerdidaTIBA");
            const tibaNeto = getRequired("ResumenIngNetoTIBA");

            // ===== Datasets opcionales GrandTotals (mismo nombre + 'GrandTotals'), formateados =====
            const stdtBrutoGT = getOptionalFormatted("ResumenIngSTDTGrandTotals");
            const stdtPerdidaGT = getOptionalFormatted("ResumenPerdidaSTDTGrandTotals");
            const stdtNetoGT = getOptionalFormatted("ResumenIngNetoSTDTGrandTotals");

            const tibaBrutoGT = getOptionalFormatted("ResumenIngTIBAGrandTotals");
            const tibaPerdidaGT = getOptionalFormatted("ResumenPerdidaTIBAGrandTotals");
            const tibaNetoGT = getOptionalFormatted("ResumenIngNetoTIBAGrandTotals");

            // ===== Workbook =====
            const wb = XLSX.utils.book_new();

            // ---- Hoja STDT
            const wsSTDT = XLSX.utils.aoa_to_sheet([[]]);
            let row = 0;
            row = appendSectionWithTotals(wsSTDT, "Resumen Ingresos Brutos (STDT)", headersResumen, propsResumen, stdtBruto, stdtBrutoGT, row);
            row = appendSectionWithTotals(wsSTDT, "Resumen Pérdida de Remuneración (STDT)", headersResumen, propsResumen, stdtPerdida, stdtPerdidaGT, row);
            row = appendSectionWithTotals(wsSTDT, "Resumen Ingresos Netos (STDT)", headersResumenNeto, propsResumenNeto, stdtNeto, stdtNetoGT, row);
            XLSX.utils.book_append_sheet(wb, wsSTDT, "STDT");

            // ---- Hoja TIBA
            const wsTIBA = XLSX.utils.aoa_to_sheet([[]]);
            row = 0;
            row = appendSectionWithTotals(wsTIBA, "Resumen Ingresos Brutos (TIBA)", headersTIBAResumen, propsTIBAResumen, tibaBruto, tibaBrutoGT, row);
            row = appendSectionWithTotals(wsTIBA, "Resumen Pérdida de Remuneración (TIBA)", headersTIBAResumen, propsTIBAResumen, tibaPerdida, tibaPerdidaGT, row);
            row = appendSectionWithTotals(wsTIBA, "Resumen Ingresos Netos (TIBA)", headersTIBAResumenNeto, propsTIBAResumenNeto, tibaNeto, tibaNetoGT, row);
            XLSX.utils.book_append_sheet(wb, wsTIBA, "TIBA");

            // ---- Ancho de columnas (solo resumen)
            const widthsResumen = headersResumen.map(h => ({ wch: Math.max(12, String(h).length) }));
            wsSTDT["!cols"] = widthsResumen;
            wsTIBA["!cols"] = widthsResumen;

            // ---- Descargar
            XLSX.writeFile(wb, "Export_TODO_STDT_TIBA.xlsx");
        }




    };
});
