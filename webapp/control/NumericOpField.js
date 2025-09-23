sap.ui.define([
  "sap/ui/core/Control",
  "sap/m/Select",
  "sap/m/Input",
  "sap/m/HBox",
  "sap/ui/core/Item",
  "sap/ui/model/Filter",
  "sap/ui/model/FilterOperator",
  "transener/ingresos/utils/types/CurrencyAR"               // <-- NUEVO
], function (Control, Select, Input, HBox, Item, Filter, FilterOperator, CurrencyAR) { // <-- NUEVO arg
  "use strict";

  function normPath(p) { if (!p) return ""; return p.startsWith("/") ? p : ("/" + p); }

  return Control.extend("transener.ingresos.control.NumericOpField", {
    metadata: {
      properties: {
        modelName:  { type: "string", defaultValue: "filterModel" },
        opPath:     { type: "string" },
        valuePath:  { type: "string" },
        field:      { type: "string" },
        opWidth:    { type: "sap.ui.core.CSSSize", defaultValue: "120px" },
        valueWidth: { type: "sap.ui.core.CSSSize", defaultValue: "300px" },
        placeholder:{ type: "string", defaultValue: "Ingrese valor" },
        useCurrency:{ type: "boolean", defaultValue: false }         // <-- NUEVO
      },
      aggregations: {
        _box: { type: "sap.m.HBox", multiple: false, visibility: "hidden" }
      }
    },

    init: function () {
      const oSelect = new Select();
      const oInput  = new Input();                                    // <- sin type acá; lo seteamos después según useCurrency
      const oBox    = new HBox({ fitContainer: true, items: [oSelect, oInput] });
      this.setAggregation("_box", oBox);
    },

    onBeforeRendering: function () {
      const sModel   = this.getModelName();
      const sOpPath  = normPath(this.getOpPath());
      const sValPath = normPath(this.getValuePath());

      const oBox    = this.getAggregation("_box");
      const oSelect = oBox.getItems()[0];
      const oInput  = oBox.getItems()[1];

      // Props visuales
      oSelect.setWidth(this.getOpWidth());
      oInput.setWidth(this.getValueWidth());
      oInput.setPlaceholder(this.getPlaceholder());

      // Operadores
      if (!oSelect.getItems().length) {
        oSelect.addItem(new Item({ key: "EQ", text: "Igual   =" }));
        oSelect.addItem(new Item({ key: "GT", text: "Mayor   >" }));
        oSelect.addItem(new Item({ key: "LT", text: "Menor   <" }));
      }

      // Binding operador (TwoWay)
      oSelect.bindProperty("selectedKey", { path: sOpPath, model: sModel, mode: sap.ui.model.BindingMode.TwoWay });

      // Binding valor (TwoWay) con o sin tipo moneda
      // Importante: si usamos tipo de moneda que usa coma, el Input debe ser "Text" (no "Number") para permitir comas.
      if (this.getUseCurrency()) {
        oInput.setType("Text");
        oInput.bindProperty("value", {
          path: sValPath,
          model: sModel,
          type: new CurrencyAR(),                     // <-- muestra 1.234,56; guarda 1234.56
          mode: sap.ui.model.BindingMode.TwoWay
        });
      } else {
        oInput.setType("Number");
        oInput.bindProperty("value", { path: sValPath, model: sModel, mode: sap.ui.model.BindingMode.TwoWay });
      }
    },

    renderer: {
      apiVersion: 2,
      render: function (rm, oControl) {
        rm.openStart("div", oControl).class("transenerNumericOpField").openEnd();
        rm.renderControl(oControl.getAggregation("_box"));
        rm.close("div");
      }
    },

    getFilter: function () {
      const sModel = this.getModelName();
      const oModel = this.getModel(sModel);
      if (!oModel) return null;

      const opKey = oModel.getProperty(normPath(this.getOpPath()));
      const rawVal = oModel.getProperty(normPath(this.getValuePath()));
      if (rawVal === "" || rawVal === null || rawVal === undefined) return null;

      // Si useCurrency=true, rawVal ya es **Number** (gracias al SimpleType). Si no, puede ser string numérica.
      const n = (typeof rawVal === "number") ? rawVal : Number(rawVal);
      if (!Number.isFinite(n)) return null;

      const map = { EQ: FilterOperator.EQ, GT: FilterOperator.GT, LT: FilterOperator.LT };
      const op = map[opKey] || FilterOperator.EQ;

      return new Filter(this.getField(), op, n);
    }
  });
});
