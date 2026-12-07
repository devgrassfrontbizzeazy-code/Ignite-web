/**
 * Pure salary calculation and validation utilities for Ignite HRMS Payroll.
 *
 * Rules:
 * - Fixed component: Configured Fixed Amount
 * - Percentage of Gross: Gross Salary * Percentage / 100
 * - Percentage of Basic: Basic Salary * Percentage / 100
 * - Gross Salary: Total earning components
 * - Employee Net Salary: Gross Salary - Employee Deductions
 * - CTC: Gross Salary + Employer Contributions
 * - Employer contributions never reduce Gross or Net Salary.
 */

const ROUNDING_TOLERANCE = 0.5;

export const round2 = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
};

export const normalizeCategory = (type) => {
  const norm = String(type || "").trim().toUpperCase();
  if (norm === "EARNING" || norm === "EARNINGS") return "EARNING";
  if (
    norm === "DEDUCTION" ||
    norm === "EMPLOYEE_DEDUCTION" ||
    norm === "EMPLOYEE DEDUCTION"
  ) {
    return "DEDUCTION";
  }
  if (
    norm === "EMPLOYER_CONTRIBUTION" ||
    norm === "EMPLOYER CONTRIBUTION"
  ) {
    return "EMPLOYER_CONTRIBUTION";
  }
  return "EARNING";
};

export const getRawCalculationMethod = (method) => {
  const norm = String(method || "").trim().toUpperCase();
  if (["FIXED", "PERCENTAGE", "SLAB", "PER_DAY", "MANUAL"].includes(norm)) {
    return norm;
  }
  return "FIXED";
};

export const normalizeCalculationMethod = (method) => {
  const norm = String(method || "").trim().toUpperCase();
  if (norm === "PERCENTAGE") return "PERCENTAGE";
  return "FIXED";
};

export const normalizePercentageBasis = (basis) => {
  const norm = String(basis || "").trim().toUpperCase();
  if (norm === "GROSS") return "GROSS";
  return "BASIC";
};

const isAdvancedConfig = (rawMethod, overrideCfg = {}, baseCfg = {}) => {
  const methodNorm = getRawCalculationMethod(rawMethod);
  if (!["FIXED", "PERCENTAGE"].includes(methodNorm)) {
    return true;
  }
  const effectiveCfg =
    overrideCfg && Object.keys(overrideCfg).length > 0 ? overrideCfg : baseCfg;
  const bases = Array.isArray(effectiveCfg?.base_components)
    ? effectiveCfg.base_components
        .map((b) => String(b || "").trim().toUpperCase())
        .filter(Boolean)
    : [];
  if (methodNorm === "PERCENTAGE") {
    if (bases.length > 1) return true;
    if (bases.length === 1 && !["BASIC", "GROSS"].includes(bases[0])) return true;
    const single = String(
      effectiveCfg?.base_component || effectiveCfg?.salaryBasis || ""
    )
      .trim()
      .toUpperCase();
    if (single && !["BASIC", "GROSS"].includes(single)) return true;
  }
  const allowedKeys = new Set([
    "calculation_method",
    "base_components",
    "base_component",
    "salaryBasis",
    "percentage",
    "is_balancing",
  ]);
  return Object.keys(effectiveCfg || {}).some((k) => !allowedKeys.has(k));
};

export const isBasicComponent = (component) => {
  const code = String(component?.code ?? component?.component_code ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");
  const name = String(component?.name ?? component?.component_name ?? "")
    .trim()
    .toLowerCase();

  return (
    ["BS", "BASIC", "BASIC_SALARY"].includes(code) ||
    /^basic(\s+salary)?$/.test(name)
  );
};

export const buildStructureRowFromComponent = (
  component,
  itemOverride = null,
  valueKey = "value"
) => {
  const overrideConfig = itemOverride?.calculation_config_override || {};
  const baseConfig = component?.calculation_config || {};

  const rawCalculationMethod = getRawCalculationMethod(
    overrideConfig.calculation_method ??
      itemOverride?.calculation_method ??
      component?.calculation_method
  );
  const method = normalizeCalculationMethod(rawCalculationMethod);

  const effectiveCfg =
    overrideConfig && Object.keys(overrideConfig).length > 0
      ? overrideConfig
      : baseConfig;

  const configuredBases = Array.isArray(effectiveCfg?.base_components)
    ? effectiveCfg.base_components
        .map((b) => String(b || "").trim().toUpperCase())
        .filter(Boolean)
    : [];

  const rawBasis =
    configuredBases[0] ??
    overrideConfig.base_component ??
    baseConfig.base_component ??
    baseConfig.salaryBasis ??
    "BASIC";

  const percentageBasis = normalizePercentageBasis(rawBasis);
  const rawBasisLabel =
    configuredBases.length > 1
      ? configuredBases.join(" + ")
      : String(rawBasis || "BASIC").trim().toUpperCase();
  const hasCustomFormula = isAdvancedConfig(
    rawCalculationMethod,
    overrideConfig,
    baseConfig
  );

  const category = normalizeCategory(
    component?.component_type ??
      itemOverride?.component_type ??
      component?.type
  );

  const rawVal = itemOverride
    ? itemOverride[valueKey] ??
      itemOverride.value ??
      itemOverride.default_value ??
      0
    : component?.default_value ?? 0;

  return {
    componentId: String(
      component?.id ??
        itemOverride?.component_id ??
        itemOverride?.component?.id ??
        ""
    ),
    name:
      component?.name ??
      component?.component_name ??
      itemOverride?.component_name ??
      itemOverride?.name ??
      "Component",
    code:
      component?.code ??
      component?.component_code ??
      itemOverride?.component_code ??
      itemOverride?.code ??
      "",
    category,
    rawCalculationMethod,
    calculationMethod: method,
    percentageBasis,
    rawBasisLabel,
    hasCustomFormula,
    rawConfigOverride: overrideConfig,
    rawBaseConfig: baseConfig,
    includeInGross:
      component?.include_in_gross ??
      itemOverride?.include_in_gross ??
      category === "EARNING",
    includeInCtc:
      component?.include_in_ctc ??
      itemOverride?.include_in_ctc ??
      category !== "DEDUCTION",
    isBalancing: Boolean(
      component?.is_balancing ??
        itemOverride?.is_balancing ??
        baseConfig?.is_balancing ??
        false
    ),
    value: rawVal === null || rawVal === undefined ? "0" : String(rawVal),
    isOverridden: Boolean(itemOverride?.is_overridden),
    overriddenAmount:
      itemOverride?.overridden_amount !== undefined &&
      itemOverride?.overridden_amount !== null
        ? Number(itemOverride.overridden_amount)
        : null,
    overrideReason: itemOverride?.override_reason || "",
  };
};

export const formatRowFormula = (row, currencySymbol = "₹") => {
  const val = Number(row?.value);
  const displayVal = Number.isFinite(val) ? val : 0;
  const rawMethod = getRawCalculationMethod(
    row?.rawCalculationMethod ?? row?.calculationMethod
  );
  if (rawMethod === "SLAB") {
    const slabBase = String(
      row?.rawConfigOverride?.base_component ||
        row?.rawBaseConfig?.base_component ||
        "GROSS"
    ).toUpperCase();
    return `Slab on ${slabBase}`;
  }
  if (rawMethod === "PER_DAY") {
    const customRate =
      row?.rawConfigOverride?.custom_rate ?? row?.rawBaseConfig?.custom_rate;
    return customRate != null
      ? `Per Day (${currencySymbol}${Number(customRate).toLocaleString("en-IN")}/day)`
      : `Per Day (${currencySymbol}${displayVal.toLocaleString("en-IN")}/mo base)`;
  }
  if (rawMethod === "MANUAL") {
    return `Manual (${currencySymbol}${displayVal.toLocaleString("en-IN")})`;
  }
  if (rawMethod === "PERCENTAGE") {
    const basisUpper = String(row?.rawBasisLabel || "").trim().toUpperCase();
    const basisLabel =
      basisUpper && !["GROSS", "BASIC"].includes(basisUpper)
        ? basisUpper
        : normalizePercentageBasis(row?.percentageBasis) === "GROSS"
          ? "Gross Salary"
          : "Basic Salary";
    return `${displayVal}% of ${basisLabel}`;
  }
  if (row?.isBalancing) {
    return "Balancing (Auto remainder)";
  }
  return `Fixed ${currencySymbol}${displayVal.toLocaleString("en-IN")}/mo`;
};

/**
 * Validate structure component rows without requiring a target salary.
 */
export const validateStructureRows = (rows = []) => {
  if (!Array.isArray(rows) || rows.length === 0) {
    return "Add at least one salary component to the structure.";
  }

  const seenIds = new Set();
  for (const row of rows) {
    const id = String(row.componentId || "");
    if (!id) {
      return "Every row must reference a valid salary component.";
    }
    if (seenIds.has(id)) {
      return `Duplicate component "${row.name || id}" is not allowed in the same structure.`;
    }
    seenIds.add(id);

    const numVal = Number(row.value);
    if (row.value === "" || !Number.isFinite(numVal) || numVal < 0) {
      return `Enter a valid non-negative ${
        row.calculationMethod === "PERCENTAGE" ? "percentage" : "amount"
      } for "${row.name || "component"}".`;
    }
    if (row.calculationMethod === "PERCENTAGE" && numVal > 100) {
      return `Percentage for "${row.name || "component"}" cannot exceed 100%.`;
    }
  }

  const earnings = rows.filter(
    (row) => normalizeCategory(row.category) === "EARNING"
  );
  if (earnings.length === 0) {
    return "Add at least one Earning component to the salary structure.";
  }

  const basicRow = earnings.find(isBasicComponent);
  const usesBasicBasis = rows.some(
    (row) =>
      !row.hasCustomFormula &&
      normalizeCalculationMethod(row.calculationMethod) === "PERCENTAGE" &&
      normalizePercentageBasis(row.percentageBasis) === "BASIC"
  );

  if (usesBasicBasis && !basicRow) {
    return "Add a Basic Salary component because another component is calculated as a percentage of Basic Salary.";
  }

  if (
    basicRow &&
    !basicRow.hasCustomFormula &&
    normalizeCalculationMethod(basicRow.calculationMethod) === "PERCENTAGE" &&
    normalizePercentageBasis(basicRow.percentageBasis) === "BASIC"
  ) {
    return "Basic Salary cannot be calculated as a percentage of Basic Salary.";
  }

  // Check if % of Gross earnings alone exceed 100%
  const grossPctSum = earnings
    .filter(
      (row) =>
        !row.hasCustomFormula &&
        normalizeCalculationMethod(row.calculationMethod) === "PERCENTAGE" &&
        normalizePercentageBasis(row.percentageBasis) === "GROSS"
    )
    .reduce((sum, row) => sum + Number(row.value), 0);

  if (grossPctSum > 100 + 0.001) {
    return `Earning percentages of Gross total ${round2(grossPctSum)}%, which exceeds 100%.`;
  }

  return "";
};

/**
 * Full deterministic salary calculation and reconciliation.
 */
export const calculateSalaryBreakdown = ({
  salaryMode = "GROSS",
  salaryFrequency = "MONTHLY",
  targetSalary = "",
  rows = [],
  requireTargetSalary = true,
  balancingComponentId = null,
} = {}) => {
  const mode = String(salaryMode || "GROSS").toUpperCase() === "CTC" ? "CTC" : "GROSS";
  const frequency =
    String(salaryFrequency || "MONTHLY").toUpperCase() === "ANNUAL"
      ? "ANNUAL"
      : "MONTHLY";

  const emptyResult = {
    valid: false,
    error: "",
    mode,
    frequency,
    monthlyTargetSalary: null,
    annualTargetSalary: null,
    basicMonthly: null,
    grossMonthly: null,
    deductionsMonthly: null,
    netMonthly: null,
    employerContributionsMonthly: null,
    ctcMonthly: null,
    grossAnnual: null,
    deductionsAnnual: null,
    netAnnual: null,
    employerContributionsAnnual: null,
    ctcAnnual: null,
    earnings: [],
    deductions: [],
    employerContributions: [],
  };

  const rowError = validateStructureRows(rows);
  if (rowError) {
    return { ...emptyResult, error: rowError };
  }

  const normalizedRows = rows.map((row) => ({
    ...row,
    category: normalizeCategory(row.category),
    calculationMethod: normalizeCalculationMethod(row.calculationMethod),
    percentageBasis: normalizePercentageBasis(row.percentageBasis),
    numericValue: Number(row.value) || 0,
    effectiveIsBalancing: Boolean(
      !row.isOverridden &&
        normalizeCategory(row.category) === "EARNING" &&
        ((balancingComponentId &&
          String(row.componentId) === String(balancingComponentId)) ||
          (!balancingComponentId && row.isBalancing))
    ),
  }));

  const hasBackendOnlyFormula = normalizedRows.some((r) => r.hasCustomFormula);
  const hasOverriddenRow = normalizedRows.some((r) => r.isOverridden);
  const balancingRow =
    normalizedRows.find((r) => r.effectiveIsBalancing) || null;

  const earningsRows = normalizedRows.filter((r) => r.category === "EARNING");
  const deductionRows = normalizedRows.filter((r) => r.category === "DEDUCTION");
  const employerRows = normalizedRows.filter(
    (r) => r.category === "EMPLOYER_CONTRIBUTION"
  );

  const hasTargetInput =
    targetSalary !== "" && targetSalary !== null && targetSalary !== undefined;

  let rawMonthlyTarget;
  let parsedTarget;

  if (!hasTargetInput) {
    const anyEarningNeedsGross = earningsRows.some(
      (r) =>
        !r.isOverridden &&
        r.calculationMethod === "PERCENTAGE" &&
        r.percentageBasis === "GROSS"
    );
    if (requireTargetSalary || anyEarningNeedsGross) {
      return {
        ...emptyResult,
        error: "Enter a target salary to calculate component amounts.",
      };
    }
    const basicCandidate = earningsRows.find(isBasicComponent);
    const derivedBasic = basicCandidate
      ? basicCandidate.isOverridden
        ? Number(basicCandidate.overriddenAmount || 0)
        : basicCandidate.numericValue
      : 0;
    rawMonthlyTarget = earningsRows.reduce((sum, r) => {
      if (r.isOverridden) return sum + Number(r.overriddenAmount || 0);
      if (r.calculationMethod === "FIXED") return sum + r.numericValue;
      return sum + round2(derivedBasic * (r.numericValue / 100));
    }, 0);
    parsedTarget = frequency === "ANNUAL" ? rawMonthlyTarget * 12 : rawMonthlyTarget;
  } else {
    parsedTarget = Number(targetSalary);
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      return {
        ...emptyResult,
        error: "Target salary must be a positive number.",
      };
    }
    rawMonthlyTarget = frequency === "ANNUAL" ? parsedTarget / 12 : parsedTarget;
  }

  const basicRow = earningsRows.find(isBasicComponent) || null;

  // Express Basic as B(G) = bFixed + bRate * G
  let bFixed = 0;
  let bRate = 0;
  if (basicRow) {
    if (basicRow.isOverridden) {
      bFixed = Number(basicRow.overriddenAmount || 0);
    } else if (basicRow.calculationMethod === "FIXED") {
      bFixed = basicRow.numericValue;
    } else {
      bRate = basicRow.numericValue / 100;
    }
  }

  let resolvedMonthlyGross = rawMonthlyTarget;

  if (mode === "CTC") {
    // Express Employer Contributions as EC(G) = kEc + rEc * G
    let kEc = 0;
    let rEc = 0;
    for (const row of employerRows) {
      if (row.isOverridden) {
        kEc += Number(row.overriddenAmount || 0);
      } else if (row.calculationMethod === "FIXED") {
        kEc += row.numericValue;
      } else if (row.percentageBasis === "GROSS") {
        rEc += row.numericValue / 100;
      } else {
        const rate = row.numericValue / 100;
        kEc += rate * bFixed;
        rEc += rate * bRate;
      }
    }

    const denominator = 1 + rEc;
    if (denominator <= 0) {
      return {
        ...emptyResult,
        error: "Invalid employer contribution configuration for CTC calculation.",
      };
    }

    resolvedMonthlyGross = (rawMonthlyTarget - kEc) / denominator;
    if (!Number.isFinite(resolvedMonthlyGross) || resolvedMonthlyGross <= 0) {
      return {
        ...emptyResult,
        error:
          "Target CTC is too low to cover fixed employer contributions.",
      };
    }
  }

  const basicMonthly = basicRow
    ? round2(
        basicRow.isOverridden
          ? Number(basicRow.overriddenAmount || 0)
          : basicRow.calculationMethod === "FIXED"
            ? basicRow.numericValue
            : resolvedMonthlyGross * (basicRow.numericValue / 100)
      )
    : 0;

  const computeRow = (row) => {
    let monthlyAmount;
    if (row.isOverridden) {
      monthlyAmount = round2(Number(row.overriddenAmount || 0));
    } else if (row.effectiveIsBalancing) {
      monthlyAmount = 0;
    } else if (row.calculationMethod === "FIXED") {
      monthlyAmount = round2(row.numericValue);
    } else {
      const baseAmount =
        row.percentageBasis === "BASIC" ? basicMonthly : resolvedMonthlyGross;
      monthlyAmount = round2(baseAmount * (row.numericValue / 100));
    }
    return {
      ...row,
      monthlyAmount,
      annualAmount: round2(monthlyAmount * 12),
    };
  };

  let earnings = earningsRows.map(computeRow);
  const deductions = deductionRows.map(computeRow);
  const employerContributions = employerRows.map(computeRow);

  if (balancingRow && hasTargetInput) {
    const fixedEmployerTotal = round2(
      employerContributions.reduce((sum, item) => sum + item.monthlyAmount, 0)
    );
    const nonBalEarnings = round2(
      earnings
        .filter((item) => !item.effectiveIsBalancing && item.includeInGross !== false)
        .reduce((sum, item) => sum + item.monthlyAmount, 0)
    );
    const targetGrossNeeded =
      mode === "CTC"
        ? round2(rawMonthlyTarget - fixedEmployerTotal)
        : round2(rawMonthlyTarget);
    const balAmount = round2(targetGrossNeeded - nonBalEarnings);
    if (balAmount < -0.01 && !hasBackendOnlyFormula) {
      return {
        ...emptyResult,
        hasBackendOnlyFormula,
        error: `Configured earnings exceed target ${mode} by ₹${round2(
          Math.abs(balAmount)
        )}, resulting in negative balancing component.`,
      };
    }
    const clampedBal = Math.max(0, balAmount);
    earnings = earnings.map((item) =>
      item.effectiveIsBalancing
        ? {
            ...item,
            monthlyAmount: clampedBal,
            annualAmount: round2(clampedBal * 12),
          }
        : item
    );
  }

  const grossMonthly = round2(
    earnings
      .filter((item) => item.includeInGross !== false)
      .reduce((sum, item) => sum + item.monthlyAmount, 0)
  );
  const deductionsMonthly = round2(
    deductions.reduce((sum, item) => sum + item.monthlyAmount, 0)
  );
  const netMonthly = round2(grossMonthly - deductionsMonthly);
  const employerContributionsMonthly = round2(
    employerContributions
      .filter((item) => item.includeInCtc !== false)
      .reduce((sum, item) => sum + item.monthlyAmount, 0)
  );
  const ctcMonthly = round2(grossMonthly + employerContributionsMonthly);

  // Validation & reconciliation against Target Gross / Target CTC
  // Skip strict client mismatch check when advanced backend formulas are used or an explicit component override shifted totals.
  if (hasTargetInput && !hasBackendOnlyFormula && !hasOverriddenRow) {
    if (grossMonthly > resolvedMonthlyGross + ROUNDING_TOLERANCE) {
      return {
        ...emptyResult,
        error:
          mode === "CTC"
            ? "Total earning components exceed the Gross Salary available within Target CTC."
            : "Total earning components exceed Target Gross Salary.",
      };
    }

    if (grossMonthly < resolvedMonthlyGross - ROUNDING_TOLERANCE) {
      return {
        ...emptyResult,
        error:
          mode === "CTC"
            ? "Configured earning components do not reconcile with Target CTC. Check earning percentages or fixed amounts."
            : "Total earning components are less than Target Gross Salary. Adjust percentages or fixed amounts so earnings match Target Gross.",
      };
    }

    if (mode === "CTC" && Math.abs(ctcMonthly - rawMonthlyTarget) > ROUNDING_TOLERANCE) {
      return {
        ...emptyResult,
        error:
          "CTC calculation could not be reconciled against Target CTC. Review component configuration.",
      };
    }
  }

  if (netMonthly < 0) {
    return {
      ...emptyResult,
      error: "Employee deductions exceed Gross Salary. Net Salary cannot be negative.",
    };
  }

  const monthlyTargetSalary = round2(rawMonthlyTarget);
  const annualTargetSalary = round2(
    parsedTarget !== null
      ? frequency === "ANNUAL"
        ? parsedTarget
        : parsedTarget * 12
      : rawMonthlyTarget * 12
  );

  return {
    valid: true,
    error: "",
    hasBackendOnlyFormula,
    hasOverriddenRow,
    mode,
    frequency,
    monthlyTargetSalary,
    annualTargetSalary,
    basicMonthly,
    grossMonthly,
    deductionsMonthly,
    netMonthly,
    employerContributionsMonthly,
    ctcMonthly,
    grossAnnual: round2(grossMonthly * 12),
    deductionsAnnual: round2(deductionsMonthly * 12),
    netAnnual: round2(netMonthly * 12),
    employerContributionsAnnual: round2(employerContributionsMonthly * 12),
    ctcAnnual: round2(ctcMonthly * 12),
    earnings,
    deductions,
    employerContributions,
  };
};
