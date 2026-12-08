import { useState, useEffect } from "react";
import {
    CalendarDays,
    CircleAlert,
    CheckCircle2,
    DollarSign,
    Save,
    RefreshCw,
    Info,
    CreditCard,
    User,
    Building2,
    FileText,
    TrendingUp,
    TrendingDown,
    Lock,
} from "lucide-react";

import Drawer from "../../common/Drawer/Drawer";
import Button from "../../common/Button/Button";
import {
    adjustPayrollRecord,
    recalculatePayrollDraft,
    overridePayrollRecordComponent,
    restorePayrollRecordComponent,
    setPayrollRecordEncashment,
    getEncashmentEligibility,
} from "../../../services/api/accountAPI";
import { useNotification } from "../../../context/NotificationContext";
import { canUpdatePayroll } from "../../../utils/permissionUtils";
import "./EmployeePayrollDetailDrawer.css";

const money = (amount) =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    }).format(Number(amount) || 0);

export default function EmployeePayrollDetailDrawer({
    open,
    onClose,
    record,
    runId,
    runStatus = "DRAFT",
    period,
    onRecordUpdated,
    onRecalculateDraft,
}) {
    const { showNotification } = useNotification();
    const notify = (type, message) => showNotification({ type, message });

    const [saving, setSaving] = useState(false);
    const [recalculating, setRecalculating] = useState(false);
    const [overrideTarget, setOverrideTarget] = useState(null); // { code, name, amount }
    const [overrideAmount, setOverrideAmount] = useState("");
    const [overrideReason, setOverrideReason] = useState("");
    const [overrideSaving, setOverrideSaving] = useState(false);
    const [encashmentOptions, setEncashmentOptions] = useState([]);
    const [encPolicyId, setEncPolicyId] = useState("");
    const [encDays, setEncDays] = useState("");
    const [encSaving, setEncSaving] = useState(false);

    // Form inputs for supported payroll-period adjustments
    const [bonus, setBonus] = useState("");
    const [deduction, setDeduction] = useState("");
    const [notes, setNotes] = useState("");

    // Populate existing manual adjustments & load encashment eligibility when record changes
    useEffect(() => {
        if (!record) return;
        let cancelled = false;
        const currentAdj = record.manual_adjustments || record.manualAdjustments || {};
        const empId = record.employee || record.employee_id || record.employeeId;

        void Promise.resolve().then(() => {
            if (cancelled) return;
            setBonus(currentAdj.bonus !== undefined && currentAdj.bonus !== null ? String(currentAdj.bonus) : "");
            setDeduction(currentAdj.deduction !== undefined && currentAdj.deduction !== null ? String(currentAdj.deduction) : "");
            setNotes(currentAdj.notes ? String(currentAdj.notes) : "");
            setOverrideTarget(null);
            setOverrideAmount("");
            setOverrideReason("");
        });

        if (open && empId && period && String(runStatus || "DRAFT").toUpperCase() === "DRAFT" && runId) {
            getEncashmentEligibility({ period, employee_id: empId, run_id: runId })
                .then((res) => {
                    if (cancelled) return;
                    const list = Array.isArray(res?.results) ? res.results : [];
                    setEncashmentOptions(list);
                    if (list.length > 0) {
                        setEncPolicyId((prev) => prev || String(list[0].leave_policy_id));
                    }
                })
                .catch(() => {
                    if (!cancelled) setEncashmentOptions([]);
                });
        } else {
            void Promise.resolve().then(() => {
                if (!cancelled) setEncashmentOptions([]);
            });
        }
        return () => {
            cancelled = true;
        };
    }, [record, open, period, runStatus, runId]);

    if (!record) return null;

    const recordId = record.id || record.recordId || record.record_id;
    const isDraft = String(runStatus || "DRAFT").toUpperCase() === "DRAFT";
    const canEdit = isDraft && Boolean(runId && recordId) && canUpdatePayroll();

    // Employee snapshot / basic info
    const snapshot = record.employee_snapshot || record.employeeSnapshot || {};
    const employeeName =
        record.employee_name ||
        record.employeeName ||
        snapshot.full_name ||
        record.name ||
        "Employee";
    const employeeCode =
        record.employee_code ||
        record.employeeCode ||
        snapshot.employee_code ||
        "—";
    const departmentName =
        record.department ||
        snapshot.department_name ||
        "—";
    const designationName =
        snapshot.designation_name ||
        record.designation ||
        "—";

    // Attendance summary
    const att = record.attendance_summary || record.attendanceSummary || {};
    const calendarDays = Number(att.total_calendar_days ?? att.calendar_days ?? 30);
    const workingDays = Number(att.working_days ?? 0);
    const weeklyOffs = Number(att.weekly_offs ?? 0);
    const holidaysCount = Number(att.holidays ?? 0);
    const payableDays = Number(att.payable_days ?? calendarDays);
    const presentDays = Number(att.present_days ?? 0);
    const paidLeaves = Number(att.approved_paid_leave_days ?? att.paid_leaves ?? 0);
    const approvedUnpaidLeaves = Number(att.unpaid_leave_days ?? 0);
    const unexcusedAbsentDays = Number(att.unexcused_absent_days ?? 0);
    const sandwichedDays = Number(att.sandwiched_days ?? 0);
    const unpaidDays = Number(
        att.total_unpaid_days ??
        record.lwp_days ??
        record.lwpDays ??
        att.unpaid_leave_days ??
        att.unpaid_days ??
        0
    );

    // Earnings & Deductions breakdowns
    const earnings = Array.isArray(record.earnings_breakdown)
        ? record.earnings_breakdown
        : Array.isArray(record.earningsBreakdown)
            ? record.earningsBreakdown
            : [];

    const deductions = Array.isArray(record.deductions_breakdown)
        ? record.deductions_breakdown
        : Array.isArray(record.deductionsBreakdown)
            ? record.deductionsBreakdown
            : [];

    const employerContributions = Array.isArray(record.employer_contributions_breakdown)
        ? record.employer_contributions_breakdown
        : Array.isArray(record.employerContributionsBreakdown)
            ? record.employerContributionsBreakdown
            : [];
    const componentNameByCode = new Map(
        [...earnings, ...deductions, ...employerContributions]
            .filter((item) => item.code && item.name)
            .map((item) => [String(item.code).toUpperCase(), item.name])
    );

    // Financial totals
    const grossSalary = Number(
        record.gross_salary ?? record.gross ?? record.gross_pay ?? 0
    );
    const totalDeductions = Number(
        record.total_deductions ?? record.totalDeductions ?? 0
    );
    const netSalary = Number(
        record.net_salary ?? record.net ?? record.net_pay ?? 0
    );
    const totalEmployerContributions = Number(
        record.total_employer_contributions ?? record.totalEmployerContributions ?? 0
    );
    const ctcAmount = Number(
        record.ctc ?? (grossSalary + totalEmployerContributions)
    );
    const lwpDaysVal = Number(record.lwp_days ?? record.lwpDays ?? unpaidDays ?? 0);
    const lwpDeductionVal = Number(record.lwp_deduction ?? record.lwpDeduction ?? 0);
    const encashmentDaysVal = Number(record.leave_encashment_days ?? record.leaveEncashmentDays ?? 0);
    const encashmentAmountVal = Number(record.leave_encashment_amount ?? record.leaveEncashmentAmount ?? 0);
    const overrideAuditTrail = Array.isArray(record.override_audit_trail)
        ? record.override_audit_trail
        : Array.isArray(record.overrideAuditTrail)
            ? record.overrideAuditTrail
            : [];

    // Exceptions & issues
    const exceptions = Array.isArray(record.exceptions)
        ? record.exceptions
        : [];

    // Handle Save Manual Adjustments
    const handleSaveAdjustments = async (e) => {
        if (e) e.preventDefault();
        if (!runId || !recordId) {
            notify("error", "Cannot save adjustments without an active draft payroll run.");
            return;
        }

        const numBonus = bonus === "" ? 0 : Number(bonus);
        const numDeduction = deduction === "" ? 0 : Number(deduction);

        if (isNaN(numBonus) || numBonus < 0) {
            notify("error", "Ad-hoc bonus must be a valid non-negative number.");
            return;
        }
        if (isNaN(numDeduction) || numDeduction < 0) {
            notify("error", "Ad-hoc deduction must be a valid non-negative number.");
            return;
        }

        setSaving(true);
        try {
            const payload = {
                manual_adjustments: {
                    bonus: numBonus,
                    deduction: numDeduction,
                    notes: notes.trim(),
                },
            };

            const response = await adjustPayrollRecord(runId, recordId, payload);
            notify("success", `Adjustments saved for ${employeeName}. Run totals updated.`);

            if (onRecordUpdated) {
                const updatedRecord = response?.record || response;
                const updatedRun = response?.payroll_run || null;
                onRecordUpdated(updatedRecord, updatedRun);
            }
        } catch (error) {
            console.error("Failed to save adjustments:", error);
            const msg =
                error?.response?.data?.error ||
                error?.response?.data?.detail ||
                "Failed to save payroll adjustments.";
            notify("error", msg);
        } finally {
            setSaving(false);
        }
    };

    // Handle Component Override
    const handleSaveComponentOverride = async (e) => {
        if (e) e.preventDefault();
        if (!overrideTarget || !runId || !recordId) return;
        const amt = Number(overrideAmount);
        if (!Number.isFinite(amt) || amt < 0) {
            notify("error", "Overridden amount must be a valid non-negative number.");
            return;
        }
        if (!overrideReason.trim()) {
            notify("error", "Please enter a reason for the component override.");
            return;
        }
        setOverrideSaving(true);
        try {
            const response = await overridePayrollRecordComponent(runId, recordId, {
                component_code: overrideTarget.code,
                overridden_amount: amt,
                reason: overrideReason.trim(),
            });
            notify("success", `${overrideTarget.name} overridden cleanly. Dependent components updated.`);
            setOverrideTarget(null);
            setOverrideAmount("");
            setOverrideReason("");
            if (onRecordUpdated) {
                onRecordUpdated(response?.record || response, response?.payroll_run || null);
            }
        } catch (error) {
            notify("error", error?.response?.data?.error || "Failed to override component.");
        } finally {
            setOverrideSaving(false);
        }
    };

    const handleRestoreComponent = async (item) => {
        if (!runId || !recordId) return;
        setOverrideSaving(true);
        try {
            const response = await restorePayrollRecordComponent(runId, recordId, {
                component_code: item.code,
                reason: "Restored to automatic calculation",
            });
            notify("success", `${item.name} restored to automatic calculation.`);
            if (onRecordUpdated) {
                onRecordUpdated(response?.record || response, response?.payroll_run || null);
            }
        } catch (error) {
            notify("error", error?.response?.data?.error || "Failed to restore automatic calculation.");
        } finally {
            setOverrideSaving(false);
        }
    };

    const handleApplyEncashment = async (daysOverride = null) => {
        if (!runId || !recordId || !encPolicyId) {
            notify("error", "Select a leave policy to apply encashment.");
            return;
        }
        const targetDays = daysOverride !== null ? daysOverride : Number(encDays);
        if (!Number.isFinite(targetDays) || targetDays < 0) {
            notify("error", "Enter a valid non-negative number of leave days to encash.");
            return;
        }
        setEncSaving(true);
        try {
            const response = await setPayrollRecordEncashment(runId, recordId, {
                leave_policy_id: Number(encPolicyId),
                days_encashed: targetDays,
            });
            notify("success", targetDays === 0 ? "Leave encashment removed from draft." : "Paid leave encashment updated.");
            if (onRecordUpdated) {
                onRecordUpdated(response?.record || response, response?.payroll_run || null);
            }
        } catch (error) {
            notify("error", error?.response?.data?.error || "Failed to update leave encashment.");
        } finally {
            setEncSaving(false);
        }
    };

    // Handle Recalculate
    const handleRecalculate = async () => {
        if (!runId) {
            notify("error", "No draft ID available to recalculate.");
            return;
        }
        setRecalculating(true);
        try {
            if (onRecalculateDraft) {
                await onRecalculateDraft();
            } else {
                const res = await recalculatePayrollDraft(runId);
                notify("success", "Payroll draft recalculated successfully.");
                if (onRecordUpdated && res?.records) {
                    const freshRecord = res.records.find(
                        (r) => String(r.id) === String(recordId)
                    );
                    if (freshRecord) onRecordUpdated(freshRecord, res);
                }
            }
        } catch (error) {
            console.error("Recalculate failed:", error);
            notify("error", error?.response?.data?.error || "Recalculation failed.");
        } finally {
            setRecalculating(false);
        }
    };

    return (
        <Drawer
            open={open}
            onClose={onClose}
            title="Payroll details"
            description={`Salary and leave breakdown for ${employeeName}`}
            width="680px"
            className="emp-payroll-drawer"
        >
            <div className="emp-payroll-drawer__content">
                {/* 1. EMPLOYEE HEADER SUMMARY CARD */}
                <div className="emp-payroll-card emp-payroll-header-card">
                    <div className="emp-payroll-header-avatar">
                        <User size={24} />
                    </div>
                    <div className="emp-payroll-header-info">
                        <div className="emp-payroll-header-title-row">
                            <h3>{employeeName}</h3>
                            <span className="emp-payroll-code-badge">{employeeCode}</span>
                            <span className={`emp-payroll-status-badge ${exceptions.length > 0 ? "has-issues" : "is-valid"}`}>
                                {exceptions.length > 0 ? "Action Required" : "Ready"}
                            </span>
                        </div>
                        <div className="emp-payroll-header-meta">
                            <span><Building2 size={13} /> {departmentName}</span>
                            {designationName && designationName !== "—" && (
                                <span>• {designationName}</span>
                            )}
                            {period && <span>• Period: <strong>{period}</strong></span>}
                        </div>
                    </div>
                </div>

                {/* 2. EXCEPTIONS & WARNINGS BANNER */}
                {exceptions.length > 0 && (
                    <div className="emp-payroll-exceptions-banner">
                        <div className="emp-payroll-exceptions-header">
                            <CircleAlert size={16} />
                            <strong>Payroll Calculation Warnings ({exceptions.length})</strong>
                        </div>
                        <ul className="emp-payroll-exceptions-list">
                            {exceptions.map((exc, idx) => (
                                <li key={idx}>{exc}</li>
                            ))}
                        </ul>
                    </div>
                )}

                {/* 3. KPI FINANCIAL SUMMARY CARDS */}
                <div className="emp-payroll-kpi-grid">
                    <div className="emp-payroll-kpi-card gross">
                        <span className="emp-payroll-kpi-icon"><TrendingUp size={16} /></span>
                        <div>
                            <span className="emp-payroll-kpi-label">Gross Salary</span>
                            <strong className="emp-payroll-kpi-val">{money(grossSalary)}</strong>
                        </div>
                    </div>
                    <div className="emp-payroll-kpi-card deductions">
                        <span className="emp-payroll-kpi-icon"><TrendingDown size={16} /></span>
                        <div>
                            <span className="emp-payroll-kpi-label">Total Deductions</span>
                            <strong className="emp-payroll-kpi-val">{money(totalDeductions)}</strong>
                        </div>
                    </div>
                    <div className="emp-payroll-kpi-card net">
                        <span className="emp-payroll-kpi-icon"><DollarSign size={16} /></span>
                        <div>
                            <span className="emp-payroll-kpi-label">Net Take-Home Pay</span>
                            <strong className="emp-payroll-kpi-val highlight">{money(netSalary)}</strong>
                        </div>
                    </div>
                    <div className="emp-payroll-kpi-card">
                        <span className="emp-payroll-kpi-icon"><Building2 size={16} /></span>
                        <div>
                            <span className="emp-payroll-kpi-label">Employer Contrib.</span>
                            <strong className="emp-payroll-kpi-val">{money(totalEmployerContributions)}</strong>
                        </div>
                    </div>
                    <div className="emp-payroll-kpi-card">
                        <span className="emp-payroll-kpi-icon"><CheckCircle2 size={16} /></span>
                        <div>
                            <span className="emp-payroll-kpi-label">Total CTC</span>
                            <strong className="emp-payroll-kpi-val">{money(ctcAmount)}</strong>
                        </div>
                    </div>
                </div>

                {/* 4. ATTENDANCE & PAID DAYS SUMMARY */}
                <div className="emp-payroll-card">
                    <div className="emp-payroll-card-header">
                        <CalendarDays size={16} />
                            <h4>Attendance and leave</h4>
                    </div>
                    <div className="emp-payroll-attendance-grid">
                        <div className="emp-payroll-att-item">
                            <span>Calendar Days</span>
                            <strong>{calendarDays}</strong>
                        </div>
                        <div className="emp-payroll-att-item">
                            <span>Payable Days</span>
                            <strong className="att-highlight">{payableDays}</strong>
                        </div>
                        <div className="emp-payroll-att-item">
                            <span>Present Days</span>
                            <strong>{presentDays}</strong>
                        </div>
                        <div className="emp-payroll-att-item">
                            <span>Paid Leaves</span>
                            <strong>{paidLeaves}</strong>
                        </div>
                        <div className="emp-payroll-att-item">
                            <span>Unpaid / LWP</span>
                            <strong className={unpaidDays > 0 ? "att-warning" : ""}>{unpaidDays}</strong>
                        </div>
                    </div>
                    {(workingDays > 0 || weeklyOffs > 0 || holidaysCount > 0) && (
                        <div className="emp-payroll-lwp-note" style={{ marginTop: "0.5rem" }}>
                            <CalendarDays size={13} />
                            <span>
                                Working days: <strong>{workingDays}</strong> · Weekly offs: <strong>{weeklyOffs}</strong> · Holidays: <strong>{holidaysCount}</strong>
                                {unpaidDays > 0 && (
                                    <>
                                        {" · "}Unpaid breakdown: {approvedUnpaidLeaves} leave, {unexcusedAbsentDays} absent
                                        {sandwichedDays > 0 ? `, ${sandwichedDays} sandwich` : ""}
                                    </>
                                )}
                            </span>
                        </div>
                    )}
                    {(unpaidDays > 0 || lwpDeductionVal > 0) && (
                        <div className="emp-payroll-lwp-note">
                            <Info size={13} />
                            <span>
                                LWP deduction: <strong>{lwpDaysVal} day(s) ({money(lwpDeductionVal)})</strong>
                                {" · "}Payable Gross after LWP: <strong>{money(Math.max(0, grossSalary - lwpDeductionVal))}</strong>
                                {" · "}Net Take-Home: <strong>{money(netSalary)}</strong>.
                            </span>
                        </div>
                    )}
                    {encashmentAmountVal > 0 && (
                        <div className="emp-payroll-lwp-note" style={{ marginTop: "0.4rem" }}>
                            <CheckCircle2 size={13} />
                            <span>
                                Unused paid leave: <strong>{encashmentDaysVal} day(s)</strong>. Leave encashment amount: <strong>{money(encashmentAmountVal)}</strong>.
                            </span>
                        </div>
                    )}
                </div>

                {canEdit && encashmentOptions.length > 0 && (
                    <div className="emp-payroll-card">
                        <div className="emp-payroll-card-header">
                            <CalendarDays size={16} />
                            <h4>Unused paid leave</h4>
                        </div>
                        <div className="emp-payroll-adj-fields" style={{ alignItems: "end" }}>
                            <div className="emp-payroll-field-group">
                                <label htmlFor="enc-policy">Paid Leave Policy</label>
                                <select
                                    id="enc-policy"
                                    value={encPolicyId}
                                    onChange={(e) => setEncPolicyId(e.target.value)}
                                    disabled={encSaving}
                                >
                                    {encashmentOptions.map((opt) => (
                                        <option key={opt.leave_policy_id} value={opt.leave_policy_id}>
                                            {opt.leave_policy_name}{" "}
                                            {opt.already_processed_or_blocked
                                                ? `(${opt.already_processed_or_blocked})`
                                                : `(Eligible: ${opt.eligible_days} unused days · ${money(opt.daily_rate)}/day)`}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="emp-payroll-field-group">
                                <label htmlFor="enc-days">Days to encash</label>
                                <input
                                    id="enc-days"
                                    type="number"
                                    min="0"
                                    step="0.5"
                                    value={encDays}
                                    onChange={(e) => setEncDays(e.target.value)}
                                    placeholder="e.g. 2"
                                    disabled={encSaving}
                                />
                            </div>
                        </div>
                        <div className="emp-payroll-adj-actions" style={{ marginTop: "0.5rem" }}>
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => handleApplyEncashment()}
                                loading={encSaving}
                            >
                                Apply Leave Encashment
                            </Button>
                            {encashmentDaysVal > 0 && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => handleApplyEncashment(0)}
                                    disabled={encSaving}
                                >
                                    Clear Encashment
                                </Button>
                            )}
                        </div>
                    </div>
                )}

                {/* 5. SALARY STRUCTURE & BANKING SNAPSHOT */}
                <div className="emp-payroll-card">
                    <div className="emp-payroll-card-header">
                        <CreditCard size={16} />
                        <h4>Salary Structure & Banking Details</h4>
                    </div>
                    <div className="emp-payroll-banking-grid">
                        <div className="emp-payroll-banking-field">
                            <span>Payment Method</span>
                            <strong>{(snapshot.payment_method || "Bank Transfer").replace(/_/g, " ")}</strong>
                        </div>
                        <div className="emp-payroll-banking-field">
                            <span>Bank Name</span>
                            <strong>{snapshot.bank_name || "—"}</strong>
                        </div>
                        <div className="emp-payroll-banking-field">
                            <span>Account Number</span>
                            <strong>{snapshot.account_number || "—"}</strong>
                        </div>
                        <div className="emp-payroll-banking-field">
                            <span>IFSC Code</span>
                            <strong>{snapshot.ifsc_code || "—"}</strong>
                        </div>
                        <div className="emp-payroll-banking-field">
                            <span>PAN Number</span>
                            <strong>{snapshot.pan_number || "—"}</strong>
                        </div>
                        <div className="emp-payroll-banking-field">
                            <span>UAN Number</span>
                            <strong>{snapshot.uan_number || "—"}</strong>
                        </div>
                    </div>
                </div>

                {/* 6. EARNINGS BREAKDOWN TABLE */}
                <div className="emp-payroll-card">
                    <div className="emp-payroll-card-header">
                        <TrendingUp size={16} />
                        <h4>Earnings Component Breakdown</h4>
                    </div>
                    <div className="emp-payroll-table-wrap">
                        <table className="emp-payroll-breakdown-table">
                            <thead>
                                <tr>
                                    <th>Earning</th>
                                    <th className="text-right">Amount (₹)</th>
                                    {canEdit && <th className="text-right">Adjustment</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {earnings.map((item, idx) => (
                                    <tr key={item.component_id || item.code || idx}>
                                        <td>
                                            <span className="component-name">
                                                {item.name || "Earning"}
                                                {item.is_overridden && " · Manually adjusted"}
                                            </span>
                                        </td>
                                        <td className="text-right font-medium">
                                            {money(item.amount)}
                                        </td>
                                        {canEdit && (
                                            <td className="text-right">
                                                {item.component_id && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            className="process-payroll-view-btn"
                                                            onClick={() => {
                                                                setOverrideTarget({ code: item.code, name: item.name, amount: item.amount });
                                                                setOverrideAmount(String(item.amount));
                                                                setOverrideReason("");
                                                            }}
                                                        >
                                                            Override amount
                                                        </button>
                                                        {item.is_overridden && (
                                                            <button
                                                                type="button"
                                                                className="process-payroll-view-btn"
                                                                style={{ marginLeft: "4px" }}
                                                                onClick={() => handleRestoreComponent(item)}
                                                            >
                                                                Restore automatic calculation
                                                            </button>
                                                        )}
                                                    </>
                                                )}
                                            </td>
                                        )}
                                    </tr>
                                ))}
                                {earnings.length === 0 && (
                                    <tr>
                                        <td colSpan={canEdit ? 3 : 2} className="text-center text-muted">
                                            No earnings components defined.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td colSpan={canEdit ? 2 : 1}><strong>Gross earnings</strong></td>
                                    <td className="text-right font-bold text-success">{money(grossSalary)}</td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>

                {/* 7. DEDUCTIONS BREAKDOWN TABLE */}
                <div className="emp-payroll-card">
                    <div className="emp-payroll-card-header">
                        <TrendingDown size={16} />
                        <h4>Deductions Breakdown</h4>
                    </div>
                    <div className="emp-payroll-table-wrap">
                        <table className="emp-payroll-breakdown-table">
                            <thead>
                                <tr>
                                    <th>Employee deduction</th>
                                    <th className="text-right">Amount (₹)</th>
                                </tr>
                            </thead>
                            <tbody>
                                {deductions.map((item, idx) => (
                                    <tr key={item.component_id || item.code || idx}>
                                        <td>
                                            <span className="component-name">{item.name || "Deduction"}</span>
                                        </td>
                                        <td className="text-right font-medium text-danger">
                                            {money(item.amount)}
                                        </td>
                                    </tr>
                                ))}
                                {deductions.length === 0 && (
                                    <tr>
                                        <td colSpan={2} className="text-center text-muted">
                                            No deductions applied.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td><strong>Total deductions</strong></td>
                                    <td className="text-right font-bold text-danger">{money(totalDeductions)}</td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>

                {/* 8. EMPLOYER CONTRIBUTIONS (ADDED ON TOP OF GROSS) */}
                {(employerContributions.length > 0 || totalEmployerContributions > 0) && (
                    <div className="emp-payroll-card">
                        <div className="emp-payroll-card-header">
                            <Building2 size={16} />
                            <h4>Employer Contributions (Added on Top of Gross)</h4>
                        </div>
                        <div className="emp-payroll-table-wrap">
                            <table className="emp-payroll-breakdown-table">
                                <thead>
                                    <tr>
                                        <th>Employer contribution</th>
                                        <th className="text-right">Amount (₹)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {employerContributions.map((item, idx) => (
                                        <tr key={item.component_id || item.code || idx}>
                                            <td>{item.name || "Employer Contribution"}</td>
                                            <td className="text-right font-medium">{money(item.amount)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr>
                                        <td><strong>Total employer contributions</strong></td>
                                        <td className="text-right font-bold">{money(totalEmployerContributions)}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </div>
                )}

                {/* Inline Component Override Modal/Box */}
                {overrideTarget && canEdit && (
                    <form onSubmit={handleSaveComponentOverride} className="emp-payroll-card" style={{ borderColor: "#0ba37f" }}>
                        <div className="emp-payroll-card-header">
                            <h4>Override amount: {overrideTarget.name}</h4>
                        </div>
                        <p className="emp-payroll-adj-help">Calculated amount: <strong>{money(overrideTarget.amount)}</strong></p>
                        <div className="emp-payroll-adj-fields">
                            <div className="emp-payroll-field-group">
                                <label htmlFor="override-amt">Replacement amount (₹)</label>
                                <input
                                    id="override-amt"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={overrideAmount}
                                    onChange={(e) => setOverrideAmount(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="emp-payroll-field-group">
                                <label htmlFor="override-reason">Reason for adjustment *</label>
                                <input
                                    id="override-reason"
                                    type="text"
                                    value={overrideReason}
                                    onChange={(e) => setOverrideReason(e.target.value)}
                                    placeholder="State reason..."
                                    required
                                />
                            </div>
                        </div>
                        <div className="emp-payroll-adj-actions" style={{ marginTop: "0.75rem" }}>
                            <Button type="submit" variant="primary" size="sm" loading={overrideSaving}>
                                Save override
                            </Button>
                            <Button type="button" variant="secondary" size="sm" onClick={() => setOverrideTarget(null)}>
                                Cancel
                            </Button>
                        </div>
                    </form>
                )}

                {overrideAuditTrail.length > 0 && (
                    <div className="emp-payroll-card">
                        <div className="emp-payroll-card-header">
                            <Info size={16} />
                            <h4>Manual adjustment history ({overrideAuditTrail.length})</h4>
                        </div>
                        <ul className="emp-payroll-exceptions-list">
                            {overrideAuditTrail.map((entry, idx) => (
                                <li key={idx}>
                                    <strong>{entry.action === "OVERRIDE" ? "Adjusted" : "Restored"}</strong> {componentNameByCode.get(String(entry.component_code || "").toUpperCase()) || "Salary component"}:{" "}
                                    {entry.action === "OVERRIDE"
                                        ? `${money(entry.previous_calculated_amount)} → ${money(entry.overridden_amount)}`
                                        : `Cleared override (${money(entry.previous_overridden_amount)})`}{" "}
                                    — "{entry.reason}" (by {entry.user_name || "Accountant"})
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                {/* 8. GROSS-TO-NET EXACT FORMULA DISPLAY */}
                <div className="emp-payroll-formula-banner">
                    <div className="emp-payroll-formula-header">
                        <FileText size={15} />
                        <span>Exact Gross-to-Net Salary Calculation</span>
                    </div>
                    <div className="emp-payroll-formula-steps">
                        <div className="emp-payroll-formula-term">
                            <span className="term-label">Gross Earnings</span>
                            <span className="term-value positive">{money(grossSalary)}</span>
                        </div>
                        <span className="term-op">−</span>
                        <div className="emp-payroll-formula-term">
                            <span className="term-label">Total Deductions</span>
                            <span className="term-value negative">{money(totalDeductions)}</span>
                        </div>
                        <span className="term-op">=</span>
                        <div className="emp-payroll-formula-term total">
                            <span className="term-label">Net Salary Payout</span>
                            <span className="term-value net">{money(netSalary)}</span>
                        </div>
                    </div>
                </div>

                {/* 9. MANUAL ADJUSTMENTS (EDITABLE PAYROLL-PERIOD INPUTS) */}
                <div className="emp-payroll-card emp-payroll-adjustments-card">
                    <div className="emp-payroll-card-header">
                        <DollarSign size={16} />
                        <h4>Payroll-Period Adjustments</h4>
                        {!canEdit && (
                            <span className="emp-payroll-lock-badge">
                                <Lock size={12} /> Read-only ({runStatus})
                            </span>
                        )}
                    </div>

                    <form onSubmit={handleSaveAdjustments} className="emp-payroll-adjustments-form">
                        <p className="emp-payroll-adj-help">
                            {canEdit
                                ? "Ad-hoc adjustments for this specific payroll period. Permanent employee salary structures remain unchanged."
                                : "Payroll adjustments cannot be modified in the current run status."}
                        </p>

                        <div className="emp-payroll-adj-fields">
                            <div className="emp-payroll-field-group">
                                <label htmlFor="adhoc-bonus">Ad-hoc Bonus / Incentive (₹)</label>
                                <input
                                    id="adhoc-bonus"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    placeholder="0.00"
                                    value={bonus}
                                    onChange={(e) => setBonus(e.target.value)}
                                    disabled={!canEdit || saving || recalculating}
                                />
                            </div>

                            <div className="emp-payroll-field-group">
                                <label htmlFor="adhoc-deduction">Ad-hoc Deduction / Fine (₹)</label>
                                <input
                                    id="adhoc-deduction"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    placeholder="0.00"
                                    value={deduction}
                                    onChange={(e) => setDeduction(e.target.value)}
                                    disabled={!canEdit || saving || recalculating}
                                />
                            </div>
                        </div>

                        <div className="emp-payroll-field-group">
                            <label htmlFor="adhoc-notes">Adjustment Remarks / Audit Note</label>
                            <textarea
                                id="adhoc-notes"
                                rows={2}
                                placeholder="State reason for manual adjustment (e.g. Festival advance, overtime incentive)..."
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                disabled={!canEdit || saving || recalculating}
                            />
                        </div>

                        {canEdit && (
                            <div className="emp-payroll-adj-actions">
                                <Button
                                    type="submit"
                                    variant="primary"
                                    disabled={saving || recalculating}
                                    loading={saving}
                                >
                                    <Save size={15} />
                                    {saving ? "Saving..." : "Save Adjustments"}
                                </Button>

                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={handleRecalculate}
                                    disabled={saving || recalculating}
                                    loading={recalculating}
                                >
                                    <RefreshCw size={15} />
                                    {recalculating ? "Recalculating..." : "Recalculate Draft"}
                                </Button>
                            </div>
                        )}
                    </form>
                </div>
            </div>
        </Drawer>
    );
}
