sap.ui.define([
  "sap/ui/model/SimpleType"
], function (SimpleType) {
  "use strict";

  // Adaptá si tu formatCurrency vive en otro módulo
  function formatCurrency(sValue) {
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
    let intPart = "", fracPart = "";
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
  }

  function parseToNumber(v) {
    // "1.234,56" -> 1234.56 (Number) | "" -> null
    if (v === null || v === undefined) return null;
    const s = String(v).trim();
    if (!s) return null;
    // quita miles, normaliza a punto decimal
    const n = Number(s.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }

  return SimpleType.extend("transener.utils.types.CurrencyAR", {
    formatValue: function (v) {
      // v llega como número del modelo => string formateada para UI
      if (v === null || v === undefined || v === "") return "";
      return formatCurrency(v);
    },
    parseValue: function (v) {
      // v llega como string de la UI => número para el modelo
      const n = parseToNumber(v);
      return n;
    },
    validateValue: function (v) {
      if (v === null) return; // permití vacío
      if (!Number.isFinite(v)) {
        throw new sap.ui.model.ValidateException("Valor inválido");
      }
    }
  });
});
