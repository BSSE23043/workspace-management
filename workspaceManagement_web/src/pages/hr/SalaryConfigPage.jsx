import { useCallback, useEffect, useReducer, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import useCompanyUsers from '../../hooks/useCompanyUsers';
import { fetchSalaryConfig, saveCompanySalaryConfig, saveEmployeeSalaryOverride } from '../../services/salaryApi';
import { isValidNumber } from '../../utils/validation';
import { Page } from '../../components/layout/AppShell';
import { Alert, Button, Card, EmptyState, Icon, IconButton, Input, Loader, Segmented } from '../../components/ui';

// Web port of SalaryConfigScreen: company-wide salary policy or a
// per-employee override, with the daily pro-rata rate derived live (same
// useReducer as the mobile screen).
const salaryReducer = (state, action) => {
  switch (action.type) {
    case 'SET_FIELD': {
      const next = { ...state, [action.field]: action.value };
      const base = Number(next.baseSalary) || 0;
      const days = Number(next.expectedWorkingDays) || 22;
      next.dailyProRata = days > 0 ? Math.round(base / days) : 0;
      return next;
    }
    case 'LOAD_CONFIG': {
      const base = Number(action.payload.baseSalary || action.payload.baseSalaryDefault || 150000);
      const days = Number(action.payload.expectedWorkingDays || action.payload.workingDaysPerPeriod || 22);
      return {
        baseSalary: String(base),
        expectedWorkingDays: String(days),
        dailyProRata: days > 0 ? Math.round(base / days) : 0,
        deductionPerAbsentDay: String(action.payload.deductionPerAbsentDay ?? 5000),
      };
    }
    default:
      return state;
  }
};

const SalaryConfigPage = () => {
  const { currentUser } = useAuth();
  const { users, loading: usersLoading, error: usersError } = useCompanyUsers();
  const [salaryConfig, setSalaryConfig] = useState({ companyWide: {}, overrides: {} });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);
  const { companyWide, overrides } = salaryConfig;
  const [activeScope, setActiveScope] = useState('COMPANY');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [state, dispatch] = useReducer(salaryReducer, companyWide, (cfg) => salaryReducer(null, { type: 'LOAD_CONFIG', payload: cfg }));

  const reload = useCallback(async () => {
    if (!currentUser?.email) {
      setLoading(false);
      setLoadError('The HR account is missing its email address.');
      return;
    }
    setLoading(true);
    try {
      const config = await fetchSalaryConfig(currentUser.email);
      setSalaryConfig(config);
      dispatch({ type: 'LOAD_CONFIG', payload: config.companyWide || {} });
      setLoadError('');
    } catch (err) {
      setLoadError(err.message || 'Could not load salary configuration from the database.');
    } finally {
      setLoading(false);
    }
  }, [currentUser?.email]);

  useEffect(() => {
    reload();
  }, [reload]);

  const eligible = users.filter((u) => u.role === 'EMPLOYEE' || u.role === 'MANAGER');
  const selectedEmployee = eligible.find((u) => u.id === selectedEmployeeId) || eligible[0];

  const configFor = (emp) =>
    overrides[emp?.email || emp?.id] || { ...companyWide, baseSalary: companyWide.baseSalary || companyWide.baseSalaryDefault };

  // Once the roster arrives in override mode, load the first employee's values.
  useEffect(() => {
    if (activeScope === 'OVERRIDE' && !selectedEmployeeId && selectedEmployee) {
      dispatch({ type: 'LOAD_CONFIG', payload: configFor(selectedEmployee) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeScope, selectedEmployee?.id]);

  const isValid =
    isValidNumber(state.baseSalary) && isValidNumber(state.expectedWorkingDays) && isValidNumber(state.deductionPerAbsentDay);

  const handleScopeChange = (scope) => {
    setActiveScope(scope);
    dispatch({ type: 'LOAD_CONFIG', payload: scope === 'COMPANY' ? companyWide : configFor(selectedEmployee) });
  };

  const handleSelectEmployee = (emp) => {
    setSelectedEmployeeId(emp.id);
    dispatch({ type: 'LOAD_CONFIG', payload: configFor(emp) });
  };

  const setField = (field) => (e) => dispatch({ type: 'SET_FIELD', field, value: e.target.value });

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isValid) {
      setActionFeedback({ tone: 'danger', title: 'Invalid Input', message: 'Please enter valid numbers for all salary parameters.' });
      return;
    }
    const payload = {
      baseSalary: parseInt(state.baseSalary, 10),
      workingDaysPerPeriod: parseInt(state.expectedWorkingDays, 10),
      deductionPerAbsentDay: parseInt(state.deductionPerAbsentDay, 10),
    };
    if (activeScope === 'OVERRIDE' && !selectedEmployee) {
      setActionFeedback({ tone: 'danger', title: 'No Employee Selected', message: 'Select an employee before saving an override.' });
      return;
    }

    setSaving(true);
    setActionFeedback(null);
    try {
      const next = activeScope === 'COMPANY'
        ? await saveCompanySalaryConfig(currentUser.email, payload)
        : await saveEmployeeSalaryOverride({
            hrEmail: currentUser.email,
            userEmail: selectedEmployee.email || selectedEmployee.id,
            config: payload,
          });
      setSalaryConfig(next);
      const savedConfig = activeScope === 'COMPANY'
        ? next.companyWide
        : next.overrides[selectedEmployee.email || selectedEmployee.id] || payload;
      dispatch({ type: 'LOAD_CONFIG', payload: savedConfig });
      setActionFeedback({
        tone: 'success',
        title: 'Saved',
        message: activeScope === 'COMPANY'
          ? 'Company-wide default salary policies updated.'
          : `Employee custom salary override updated for ${selectedEmployee.name}.`,
      });
    } catch (err) {
      setActionFeedback({ tone: 'danger', title: 'Save Failed', message: err.message || 'Could not save salary configuration.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Page
      eyebrow="Policy & Compensation Control"
      title="HR Salary & Custom Deduction"
      back="/hr/payroll"
      actions={<IconButton icon="refresh" label="Reload salary configuration" onClick={reload} />}
    >
      {Boolean(loadError) && <Alert tone="danger" title="Could not load salary configuration">{loadError}</Alert>}
      {Boolean(usersError) && <Alert tone="danger" title="Company roster unavailable">{usersError}</Alert>}
      {actionFeedback && <Alert tone={actionFeedback.tone} title={actionFeedback.title}>{actionFeedback.message}</Alert>}
      {loading || usersLoading ? (
        <Loader label="Loading salary configuration…" />
      ) : (
        <>
      <div className="mb-12">
        <Segmented
          value={activeScope}
          onChange={handleScopeChange}
          options={[
            { value: 'COMPANY', label: 'Company-Wide Default' },
            { value: 'OVERRIDE', label: `Employee Override (${selectedEmployee?.name?.split(' ')[0] || 'Individual'})` },
          ]}
        />
      </div>

      {activeScope === 'OVERRIDE' && (
        <Card title="Select Employee to Configure Overrides">
          {eligible.length === 0 ? (
            <EmptyState icon="people" title="No employees" message="There are no employees or managers in your company yet." />
          ) : (
            <div className="emp-chip-row">
              {eligible.map((emp) => {
                const selected = emp.id === selectedEmployee?.id;
                const cfg = configFor(emp);
                return (
                  <button
                    key={emp.id}
                    type="button"
                    className={`emp-chip ${selected ? 'is-selected' : ''}`}
                    onClick={() => handleSelectEmployee(emp)}
                    aria-pressed={selected}
                  >
                    <span className="emp-chip-name">
                      {emp.name} {selected && <Icon name="checkmark-circle" size={13} />}
                    </span>
                    <span className="list-item-sub">{emp.id}</span>
                    <span className="emp-chip-salary">
                      Base: PKR {Number(cfg.baseSalary || 150000).toLocaleString()}
                      {overrides[emp.email || emp.id] ? ' • custom' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      )}

      <form onSubmit={handleSave} noValidate>
        <div className="grid-2 hr-config-grid">
          <Card title="Base Earning & Pro-Rata Parameters">
            <Input label="Base Monthly Salary (PKR)" value={state.baseSalary} onChange={setField('baseSalary')} inputMode="numeric" placeholder="150000" />
            <Input
              label="Expected Working Days / Month"
              value={state.expectedWorkingDays}
              onChange={setField('expectedWorkingDays')}
              inputMode="numeric"
              placeholder="22"
            />
            <p className="pro-rata-pill">
              <Icon name="cash" size={15} /> Standard Daily Pro-Rata Rate: {Number(state.dailyProRata).toLocaleString()} PKR / day
            </p>
          </Card>
          <Card title="Deductions & Absence Penalty Rates">
            <Input
              label="Deduction per Absent Day (PKR / Day)"
              value={state.deductionPerAbsentDay}
              onChange={setField('deductionPerAbsentDay')}
              inputMode="numeric"
              placeholder="5000"
            />
          </Card>
        </div>

        {isValid ? (
          <Alert tone="success">Valid numeric deduction rates configured</Alert>
        ) : (
          <Alert tone="danger">Please enter valid numeric values for all fields</Alert>
        )}
        <div className="form-actions">
          <Button type="submit" size="lg" icon="checkmark" loading={saving} disabled={Boolean(loadError)}>
            Save Salary Configuration
          </Button>
        </div>
      </form>
        </>
      )}
    </Page>
  );
};

export default SalaryConfigPage;
