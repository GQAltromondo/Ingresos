sap.ui.define(["transener/ingresos/utils/ModelHelper"], function (ModelHelper) {
  "use strict";

  /***** ===================== HELPERS COMPARTIDOS ===================== *****/
  const toNumber = (v) => {
    if (v == null) return 0;
    if (typeof v === "number") return isNaN(v) ? 0 : v;
    const s = String(v).trim();
    if (!s) return 0;
    const out = (s.includes(",") && s.includes(".")) ? s.replace(/\./g, "").replace(",", ".") : s.replace(",", ".");
    const n = parseFloat(out);
    return isNaN(n) ? 0 : n;
  };
  const pad2 = (n) => (n < 10 ? "0" + n : "" + n);
  const monthFromISO = (s) => (s ? s.split("-")[1] : "");
  const normalizeDate = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const formatDMYdot = (d) => `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;

  // Cabecera común (labels + descripciones)
  const HEADER_LABELS = [
    "BUKRS","BLART","BLDAT","BUDAT","MONAT","BKTXT","WAERS",
    "LDGRP","KURSF_EXT","WWERT","XBLNR","PARGB_HDR","XMWST"
  ];
  const HEADER_DESCS = [
    "*Sociedad (4)","*Tipo de asiento contable (2)","*Fecha de registro diario",
    "*Fecha de contabilización","Mes contable (2)","Texto de cabecera del documento (25)",
    "*Moneda de transacción (5)","Grupo ledgers (4)","Tipo de cambio (12)",
    "Fecha de conversión de moneda","Número de documento de referencia (16)",
    "División del interlocutor (4)","¿Calcular impuesto automáticamente? (1)"
  ];

  // Detalle común (labels + descripciones)
  const DETAIL_LABELS = [
    "BUKRS","HKONT","SGTXT","WRSOL","WRHAB","DMBTR","DMBE2","MWSKZ","TXJCD",
    "KOSTL","PRCTR","AUFNR","PS_POSID","VALUT","HBKID","HKTID","ZUONR","VBUND",
    "SEGMENT","NPLNR","VORNR"
  ];
  const DETAIL_DESCS = [
    "Sociedad (4)","Cuenta de mayor (10)","Texto posición (50)",
    "Cargo (Debe)","Haber","Importe en moneda de sociedad",
    "Importe en segunda moneda local (ML2)","Indicador de IVA (2)","Domicilio fiscal (15)",
    "Centro de coste (10)","Centro de beneficio (10)","Número de orden (12)","Elemento PEP (24)",
    "Fecha valor","Banco propio (5)","Cuenta banco propio (5)","Número de asignación (18)",
    "Sociedad asociada (6)","Segmento (10)","Grafo (12)","Nº Operación (4)"
  ];

  // Textos superiores de la hoja "Data" (no mueven B8/B14)
  const addTopScaffold = (ws) => {
    ws["A1"] = { v: "Upload entrada de diario general" };
    ws["A2"] = { v: "// Para agregar columnas de campos a la plantilla, agregue nombres técnicos." };
    ws["A3"] = { v: "// Para obtener una lista completa de columnas de campos y sus nombres técnicos, elija ? en la esquina superior derecha de la imagen de aplicación y luego vea la entrada Navegar de la ayuda" };

    
    
    ws["A7"] = { v: 1 };
    ws["B7"] = { v: "Linea cabecera" };
    ws["B12"] = { v: "Part.ind." };
  };

  // Formatos: fechas cabecera + importes detalle (sólo si hay número)
  const applyFormats = (ws, headerOrigin, detailOrigin, detailRowsCount) => {
    const encode = XLSX.utils.encode_cell;

    // Fechas BLDAT/BUDAT (Date reales) -> formato dd.mm.yyyy
    const idxBLDAT = HEADER_LABELS.indexOf("BLDAT");
    const idxBUDAT = HEADER_LABELS.indexOf("BUDAT");
    const rVals = headerOrigin.r + 2; // fila de valores (labels, desc, valores)
    if (idxBLDAT >= 0) {
      const addr = encode({ r: rVals, c: headerOrigin.c + idxBLDAT });
      if (ws[addr]) ws[addr].z = "dd.mm.yyyy";
    }
    if (idxBUDAT >= 0) {
      const addr = encode({ r: rVals, c: headerOrigin.c + idxBUDAT });
      if (ws[addr]) ws[addr].z = "dd.mm.yyyy";
    }

    // Importes detalle: WRSOL, WRHAB, DMBTR, DMBE2 -> #,##0.00 cuando haya número
    const idxs = ["WRSOL","WRHAB","DMBTR","DMBE2"]
      .map(k => DETAIL_LABELS.indexOf(k))
      .filter(i => i >= 0);

    const firstDataRow = detailOrigin.r + 2; // tras labels/desc
    for (let i = 0; i < detailRowsCount; i++) {
      const r = firstDataRow + i;
      for (const idx of idxs) {
        const addr = encode({ r, c: detailOrigin.c + idx });
        const cell = ws[addr];
        if (cell && typeof cell.v === "number") {
          cell.z = "#,##0.00";
        }
      }
    }
  };

  // Hoja 1 con líneas BDC
  const getBdcLines = (tipo, sociedad, hoy, monat) => {
    const bkxt =
      tipo === "ingresos" ? "Provisión Ingresos" :
      tipo === "perdidas" ? "Provisión Perdidas" :
      "Provisión Premios";

    const zbudat = formatDMYdot(hoy);  // Fecha de documento
    const zbldat = formatDMYdot(hoy);  // Fecha de contabilización
    const zmes   = monat;              // Mes contable (MM)

    return [
      "add_bdc_dynpro( iv_program = 'SAPLF040' iv_dynpro = '0100' ).",
      "add_bdc_field( iv_field_name = 'BDC_OKCODE' iv_field_value = '/00' ).  \" Confirmar pantalla",
      `add_bdc_field( iv_field_name = 'BKPF-BUKRS' iv_field_value = '${sociedad}' ).  \" Sociedad`,
      "add_bdc_field( iv_field_name = 'BKPF-BLART' iv_field_value = 'SA' ).    \" Clase de documento",
      `add_bdc_field( iv_field_name = 'BKPF-BUDAT' iv_field_value = '${zbudat}' ).  \" Fecha de documento`,
      `add_bdc_field( iv_field_name = 'BKPF-BLDAT' iv_field_value = '${zbldat}' ).  \" Fecha de contabilización`,
      "add_bdc_field( iv_field_name = 'BKPF-WAERS' iv_field_value = 'ARS' ). \"Moneda del documento",
      `add_bdc_field( iv_field_name = 'BKPF-MONAT' iv_field_value = '${zmes}' ). \"Mes`,
      `add_bdc_field( iv_field_name = 'BKPF-BKTXT' iv_field_value = '${bkxt}' ). \"Texto de cabecera`,
      "add_bdc_field( iv_field_name = 'RF05V-NEWBS' iv_field_value = '40' ).  \" Clave de contabilización 40",
      "\"Agregar acá lógica para diferenciar por sociedad las cuentas mayores",
      "add_bdc_field( iv_field_name = 'RF05V-NEWKO' iv_field_value = '1320101' ).   \" Número de cuenta mayor"
    ];
  };
 const buildHoja1 = (tipo, sociedad, hoy, monat) => {
  const lines = getBdcLines(tipo, sociedad, hoy, monat);

  // convertir a matriz de una sola columna
  const aoa = lines.map(l => [l]);

  // hoja vacía
  const ws = XLSX.utils.aoa_to_sheet([]);

  // agregar las líneas a partir de A4
  XLSX.utils.sheet_add_aoa(ws, aoa, { origin: "A4" });

  // ajustar ancho columna A
  ws["!cols"] = [{ wch: 140 }];

  return ws;
};


  // Dataset según sociedad
  const getIngresosDataset = (oView, sociedad) => {
    if (sociedad === "300") {
      const aTiba = ModelHelper.getModel(oView, "IngresosEquipos").getData() || [];
      const aIngresos = ModelHelper.getModel(oView, "IngresosEquiposTIBA").getData() || [];
      return [...aTiba, ...aIngresos];
    }
    return (ModelHelper.getModel(oView, "IngresosEquipos").getData() || []);
  };

  /***** ===================== GENERADORES ===================== *****/

  function generarAsientoIngresos(oView) {
    if (!window.XLSX) {
      sap.m.MessageBox.error("No se encontró XLSX en la ventana.");
      return;
    }

    const sociedad = ModelHelper.getModel(oView, "Empresa").getProperty("/selectedSociety");
    let aData = getIngresosDataset(oView, sociedad);
    if (!aData.length) {
      sap.m.MessageToast.show("No hay datos para exportar.");
      return;
    }

    const hoy = normalizeDate(new Date());
    const MONAT = monthFromISO(hoy.toISOString().slice(0, 10));

    const aValidItems = aData.filter(it => toNumber(it.RemBruta) > 0 && !!it.Cebe);
    if (!aValidItems.length) {
      sap.m.MessageToast.show("No hay ítems válidos con Cebe y RemBruta > 0.");
      return;
    }

    const totalRem = aValidItems.reduce((s, it) => s + toNumber(it.RemBruta), 0);

    // CABECERA
    const headerValues = [
      sociedad,"S6",hoy,hoy,MONAT,
      "ProvIngresosTotal" + MONAT + hoy.getFullYear(),"ARS",
      "0L","","","PROV INGRESOS","",""
    ];
    const headerBlock = [HEADER_LABELS, HEADER_DESCS, headerValues];

    // DETALLE (WRHAB total, WRSOL vacío)
    const detailBlock = [
      DETAIL_LABELS,
      DETAIL_DESCS,
      [sociedad,"","Prevision Ingresos Brutos total","", totalRem,
       "","","CX","","","","","","","","","","","","",""]
    ];

    // DEBE por ítem (WRSOL número, WRHAB vacío)
    aValidItems.forEach((it) => {
      const debe = toNumber(it.RemBruta);
      const hkont = it.CtaIngBruto || "";
      const sgtxt = ("Ingresos Brutos Equipo " + (it.Codigoequipo || "")).substring(0, 50);
      detailBlock.push([
        sociedad, hkont, sgtxt, debe, "",
        "","", "CX", "", "", it.Cebe || "", "",
        "", "", "", "", "", "", "", "", ""
      ]);
    });

    // ===== XLSX =====
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([[]]); // "Data"
    addTopScaffold(ws);

    const headerOrigin = { r: 7,  c: 1 }; // B8
    const detailOrigin = { r: 13, c: 1 }; // B14
    XLSX.utils.sheet_add_aoa(ws, headerBlock, { origin: headerOrigin });
    XLSX.utils.sheet_add_aoa(ws, detailBlock, { origin: detailOrigin });

    applyFormats(ws, headerOrigin, detailOrigin, detailBlock.length - 2);

    ws["!cols"] = Array(22).fill({ wch: 16 });

    // Hoja 1 con BDC
    const ws2 = buildHoja1("ingresos", sociedad, hoy, MONAT);

    XLSX.utils.book_append_sheet(wb, ws,  "Data");
    XLSX.utils.book_append_sheet(wb, ws2, "Hoja 1");

    const nombre = `Asiento_Previsional_IngBruto_${hoy.getFullYear()}${pad2(hoy.getMonth() + 1)}.xlsx`;
    XLSX.writeFile(wb, nombre);
    sap.m.MessageToast.show("Exportación Asiento Ingresos Brutos generado (formato y textos unificados).");
  }

  function generarAsientoPerdidas(oView) {
    if (!window.XLSX) {
      sap.m.MessageBox.error("No se encontró XLSX en la ventana.");
      return;
    }

    const sociedad = ModelHelper.getModel(oView, "Empresa").getProperty("/selectedSociety");
    let aData = getIngresosDataset(oView, sociedad);
    if (!aData.length) {
      sap.m.MessageToast.show("No hay datos para exportar.");
      return;
    }

    const hoy = normalizeDate(new Date());
    const MONAT = monthFromISO(hoy.toISOString().slice(0, 10));

    const aValidItems = aData.filter(it => toNumber(it.Perdida) > 0 && !!it.Cebe);
    if (!aValidItems.length) {
      sap.m.MessageToast.show("No hay datos para calcular Perdidas.");
      return;
    }

    const totalRem = aValidItems.reduce((s, it) => s + toNumber(it.Perdida), 0);

    // CABECERA (respeta tu BKTXT original para este tipo)
    const headerValues = [
      sociedad, "S6", hoy, hoy, MONAT,
      "ProvIngresosTotal" + MONAT + "2025", "ARS", "0L", "", "", "PROV INGRESOS", "", ""
    ];
    const headerBlock = [HEADER_LABELS, HEADER_DESCS, headerValues];

    // DETALLE (haber total, WRSOL vacío)
    const detailBlock = [
      DETAIL_LABELS,
      DETAIL_DESCS,
      [sociedad, "", "Provision Perdida de Remuneracion", "", totalRem,
       "","", "CX", "", "", "", "", "", "", "", "", "", "", "", "", ""]
    ];

    // DEBE por ítem
    aValidItems.forEach((it) => {
      const debe = toNumber(it.Perdida);
      const hkont = it.CtaPerdRem || "";
      const sgtxt = ("Perdida de Remunerácion Equipo " + (it.Codigoequipo || "")).substring(0, 50);
      detailBlock.push([
        sociedad, hkont, sgtxt, debe, "",
        "","", "CX", "", "", it.Cebe || "", "",
        "", "", "", "", "", "", "", "", ""
      ]);
    });

    // ===== XLSX =====
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([[]]);
    addTopScaffold(ws);

    const headerOrigin = { r: 7,  c: 1 };
    const detailOrigin = { r: 13, c: 1 };
    XLSX.utils.sheet_add_aoa(ws, headerBlock, { origin: headerOrigin });
    XLSX.utils.sheet_add_aoa(ws, detailBlock, { origin: detailOrigin });

    applyFormats(ws, headerOrigin, detailOrigin, detailBlock.length - 2);

    ws["!cols"] = Array(22).fill({ wch: 16 });

    // Hoja 1 con BDC
    const ws2 = buildHoja1("perdidas", sociedad, hoy, MONAT);

    XLSX.utils.book_append_sheet(wb, ws,  "Data");
    XLSX.utils.book_append_sheet(wb, ws2, "Hoja 1");

    const nombre = `Asiento_Previsional_Perdida_${hoy.getFullYear()}${pad2(hoy.getMonth() + 1)}.xlsx`;
    XLSX.writeFile(wb, nombre);
    sap.m.MessageToast.show("Exportacion Asiento Perdidas generado (formato y textos unificados).");
  }

  function generarAsientoPremio(oView) {
    if (!window.XLSX) {
      sap.m.MessageBox.error("No se encontró XLSX en la ventana.");
      return;
    }

    const sociedad = ModelHelper.getModel(oView, "Empresa").getProperty("/selectedSociety");
    let aData = getIngresosDataset(oView, sociedad);
    if (!aData.length) {
      sap.m.MessageToast.show("No hay datos para exportar.");
      return;
    }

    const hoy = normalizeDate(new Date());
    const MONAT = monthFromISO(hoy.toISOString().slice(0, 10));

    const aValidItems = aData.filter(it => toNumber(it.Premio) > 0 && !!it.Cebe);
    if (!aValidItems.length) {
      sap.m.MessageToast.show("No hay datos para calcular Premios.");
      return;
    }

    const totalRem = aValidItems.reduce((s, it) => s + toNumber(it.Premio), 0);

    // CABECERA (respeta tu BKTXT original para este tipo)
    const headerValues = [
      sociedad, "S6", hoy, hoy, MONAT,
      "ProvIngresosTotal" + MONAT + "2025", "ARS", "0L", "", "", "PROV INGRESOS", "", ""
    ];
    const headerBlock = [HEADER_LABELS, HEADER_DESCS, headerValues];

    // DETALLE (haber total, WRSOL vacío)
    const detailBlock = [
      DETAIL_LABELS,
      DETAIL_DESCS,
      [sociedad, "", "Provision Premios", "", totalRem,
       "","", "CX", "", "", "", "", "", "", "", "", "", "", "", "", ""]
    ];

    // DEBE por ítem
    aValidItems.forEach((it) => {
      const debe = toNumber(it.Premio);
      const hkont = it.CtaPremio || "6110104";
      const sgtxt = ("Premio Equipo " + (it.Codigoequipo || "")).substring(0, 50);
      detailBlock.push([
        sociedad, hkont, sgtxt, debe, "",
        "","", "CX", "", "", it.Cebe || "", "",
        "", "", "", "", "", "", "", "", ""
      ]);
    });

    // ===== XLSX =====
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([[]]);
    addTopScaffold(ws);

    const headerOrigin = { r: 7,  c: 1 };
    const detailOrigin = { r: 13, c: 1 };
    XLSX.utils.sheet_add_aoa(ws, headerBlock, { origin: headerOrigin });
    XLSX.utils.sheet_add_aoa(ws, detailBlock, { origin: detailOrigin });

    applyFormats(ws, headerOrigin, detailOrigin, detailBlock.length - 2);

    ws["!cols"] = Array(22).fill({ wch: 16 });

    // Hoja 1 con BDC
    const ws2 = buildHoja1("premio", sociedad, hoy, MONAT);

    XLSX.utils.book_append_sheet(wb, ws,  "Data");
    XLSX.utils.book_append_sheet(wb, ws2, "Hoja 1");

    const nombre = `Asiento_Previsional_Premio_${hoy.getFullYear()}${pad2(hoy.getMonth() + 1)}.xlsx`;
    XLSX.writeFile(wb, nombre);
    sap.m.MessageToast.show("Exportacion Asiento Premios generado (formato y textos unificados).");
  }

  /***** ===================== API DEL SERVICIO ===================== *****/
  return {
    generarAsientoIngresos,
    generarAsientoPerdidas,
    generarAsientoPremio
  };
});
