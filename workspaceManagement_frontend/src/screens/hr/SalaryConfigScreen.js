import React, { useReducer, useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import {
  fetchSalaryConfigApi,
  saveCompanySalaryConfigApi,
  saveEmployeeSalaryOverrideApi,
} from '../../services/salaryApi';
import { fetchCompanyUsersApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/useTheme';
import HeaderBar from '../../components/common/HeaderBar';
import AppButton from '../../components/common/AppButton';
import ChipButton from '../../components/common/ChipButton';
import AppInput from '../../components/common/AppInput';
import Icon from '../../components/common/Icon';
import { isValidNumber } from '../../utils/validation';

// Syllabus Requirement: useReducer for complex salary configuration state
const salaryReducer = (state, action) => {
  switch (action.type) {
    case 'SET_FIELD': {
      const nextState = { ...state, [action.field]: action.value };
      const base = Number(nextState.baseSalary) || 0;
      const days = Number(nextState.expectedWorkingDays) || 22;
      nextState.dailyProRata = days > 0 ? Math.round(base / days) : 0;
      return nextState;
    }
    case 'LOAD_CONFIG': {
      const base = Number(action.payload.baseSalary || 150000);
      const days = Number(action.payload.expectedWorkingDays || action.payload.workingDaysPerPeriod || 22);
      return {
        baseSalary: String(base),
        expectedWorkingDays: String(days),
        dailyProRata: days > 0 ? Math.round(base / days) : 0,
        deductionPerAbsentDay: String(action.payload.deductionPerAbsentDay || 5000),
      };
    }
    default:
      return state;
  }
};

const initialSalaryState = {
  baseSalary: '150000',
  expectedWorkingDays: '22',
  dailyProRata: 6818,
  deductionPerAbsentDay: '5000',
};

export const SalaryConfigScreen = ({ navigation }) => {
  const { getRolePalette } = useTheme();
  const palette = getRolePalette('HR');
  const { currentUser } = useAuth();

  const [salaryConfig, setSalaryConfig] = useState({ companyWide: {}, overrides: {} });
  const [users, setUsers] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [activeScope, setActiveScope] = useState('COMPANY'); // 'COMPANY' | 'OVERRIDE'
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [state, dispatch] = useReducer(salaryReducer, initialSalaryState);

  const load = useCallback(async () => {
    if (!currentUser?.email || !currentUser?.companyId) {
      setLoadError('The HR account is missing its company assignment.');
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      setLoadError('');
      const [config, companyUsers] = await Promise.all([
        fetchSalaryConfigApi(currentUser.email),
        fetchCompanyUsersApi(currentUser.companyId),
      ]);
      const nextConfig = config || { companyWide: {}, overrides: {} };
      setSalaryConfig(nextConfig);
      setUsers(companyUsers);
      dispatch({ type: 'LOAD_CONFIG', payload: nextConfig.companyWide || {} });
      if (!selectedEmployeeId && companyUsers.length > 0) {
        const firstEmployee = companyUsers.find(
          (user) => user.role === 'EMPLOYEE' || user.role === 'MANAGER'
        );
        if (firstEmployee) setSelectedEmployeeId(firstEmployee.id);
      }
    } catch (error) {
      setSalaryConfig({ companyWide: {}, overrides: {} });
      setUsers([]);
      setLoadError(error.message || 'Could not load salary settings.');
    } finally {
      setIsLoading(false);
    }
  }, [currentUser?.email, currentUser?.companyId, selectedEmployeeId]);
  useEffect(() => {
    load();
    const unsubscribe = navigation.addListener('focus', load);
    return () => unsubscribe();
  }, [navigation, load]);
  const { companyWide, overrides } = salaryConfig;

  const eligibleEmployees = (users || []).filter(
    (u) => u.role === 'EMPLOYEE' || u.role === 'MANAGER'
  );
  const selectedEmployee =
    eligibleEmployees.find((u) => u.id === selectedEmployeeId) || eligibleEmployees[0];

  // Validate numeric fields
  const isValid =
    isValidNumber(state.baseSalary) &&
    isValidNumber(state.expectedWorkingDays) &&
    isValidNumber(state.deductionPerAbsentDay);

  const handleSelectEmployee = (emp) => {
    setSelectedEmployeeId(emp.id);
    const empConfig = overrides[emp.id] || {
      ...companyWide,
      baseSalary: emp.baseSalary || companyWide.baseSalary || 150000,
    };
    dispatch({ type: 'LOAD_CONFIG', payload: empConfig });
  };

  const handleScopeChange = (scope) => {
    setActiveScope(scope);
    if (scope === 'COMPANY') {
      dispatch({ type: 'LOAD_CONFIG', payload: companyWide });
    } else {
      const empConfig = overrides[selectedEmployeeId] || {
        ...companyWide,
        baseSalary: selectedEmployee?.baseSalary || 150000,
      };
      dispatch({ type: 'LOAD_CONFIG', payload: empConfig });
    }
  };

  const handleSave = async () => {
    if (!isValid) {
      Alert.alert('Invalid Input', 'Please enter valid numbers for all salary parameters.');
      return;
    }

    const payload = {
      baseSalary: parseInt(state.baseSalary, 10),
      workingDaysPerPeriod: parseInt(state.expectedWorkingDays, 10),
      deductionPerAbsentDay: parseInt(state.deductionPerAbsentDay, 10),
    };

    try {
      if (activeScope === 'COMPANY') {
        const next = await saveCompanySalaryConfigApi(currentUser.email, payload);
        setSalaryConfig(next);
        Alert.alert('Saved', 'Company-wide default salary policies updated.');
      } else if (selectedEmployee) {
        const next = await saveEmployeeSalaryOverrideApi({
          hrEmail: currentUser.email,
          userEmail: selectedEmployee.email || selectedEmployee.id,
          config: payload,
        });
        setSalaryConfig(next);
        Alert.alert('Saved', `Employee custom salary override updated for ${selectedEmployee.name || 'employee'}.`);
      } else {
        Alert.alert('No Employee Selected', 'Select an employee before saving an override.');
      }
    } catch (error) {
      Alert.alert('Save Failed', error.message || 'Could not save salary configuration.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <HeaderBar
        title="HR Salary & Custom Deduction"
        subtitle="Policy & Compensation Control"
        showBack
        navigation={navigation}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {loadError ? (
          <Text style={styles.loadError}>{loadError}</Text>
        ) : null}
        {isLoading ? (
          <Text style={styles.loadError}>Loading salary configuration...</Text>
        ) : null}
        {/* Segmented Switcher */}
        <View style={[styles.segmentedWrap, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          <ChipButton
            variant="segment"
            selected={activeScope === 'COMPANY'}
            label="Company-Wide Default"
            onPress={() => handleScopeChange('COMPANY')}
            activeColor={palette.primary}
            style={styles.segmentBtn}
          />
          <ChipButton
            variant="segment"
            selected={activeScope === 'OVERRIDE'}
            label={`Employee Override (${selectedEmployee?.name?.split(' ')[0] || 'Individual'})`}
            onPress={() => handleScopeChange('OVERRIDE')}
            activeColor={palette.primary}
            style={styles.segmentBtn}
          />
        </View>

        {/* Employee Selector when in OVERRIDE mode */}
        {activeScope === 'OVERRIDE' && (
          <View style={[styles.employeeSelectorCard, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
            <View style={styles.selectorHeaderRow}>
              <Icon name="people" size={16} color={palette.primary} />
              <Text style={[styles.selectorTitle, { color: palette.textPrimary }]}>
                Select Employee to Configure Overrides:
              </Text>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.empChipsScroll}>
              {eligibleEmployees.map((emp) => {
                const isSelected = emp.id === selectedEmployeeId;
                return (
                  <ChipButton
                    key={emp.id}
                    variant="chip"
                    selected={isSelected}
                    onPress={() => handleSelectEmployee(emp)}
                    activeColor={palette.primary}
                    style={styles.empChip}
                  >
                    <View style={styles.empChipTop}>
                      <Text style={[styles.empChipName, { color: palette.textPrimary, fontWeight: isSelected ? '800' : '600' }]}>
                        {emp.name}
                      </Text>
                      {isSelected && <Icon name="checkmark-circle" size={14} color={palette.primary} />}
                    </View>
                    <Text style={[styles.empChipSub, { color: palette.textSecondary }]}>
                      {emp.id}{emp.department ? ` • ${emp.department}` : ''}
                    </Text>
                    <Text style={[styles.empChipSalary, { color: palette.primary }]}>
                      Base: PKR {Number(emp.baseSalary || 150000).toLocaleString()}
                    </Text>
                  </ChipButton>
                );
              })}
            </ScrollView>
          </View>
        )}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
            Base Earning & Pro-Rata Parameters
          </Text>

          <AppInput
            label="Base Monthly Salary (PKR)"
            value={state.baseSalary}
            onChangeText={(v) => dispatch({ type: 'SET_FIELD', field: 'baseSalary', value: v })}
            keyboardType="numeric"
            placeholder="150000"
          />

          <AppInput
            label="Expected Working Days / Month"
            value={state.expectedWorkingDays}
            onChangeText={(v) => dispatch({ type: 'SET_FIELD', field: 'expectedWorkingDays', value: v })}
            keyboardType="numeric"
            placeholder="22"
          />

          {/* Auto calculated Pro Rata Pill */}
          <View style={styles.proRataPill}>
            <Icon name="cash" size={15} color="#0F766E" />
            <Text style={styles.proRataText}>
              Standard Daily Pro-Rata Rate: {Number(state.dailyProRata).toLocaleString()} PKR / day
            </Text>
          </View>
        </View>

        {/* Deductions Policy Card */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.cardBorder }]}>
          <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
            Deductions & Absence Penalty Rates
          </Text>

          <AppInput
            label="Deduction per Absent Day (PKR / Day)"
            value={state.deductionPerAbsentDay}
            onChangeText={(v) =>
              dispatch({ type: 'SET_FIELD', field: 'deductionPerAbsentDay', value: v })
            }
            keyboardType="numeric"
            placeholder="5000"
          />
        </View>

        {/* Inline Confirmation or Error banner */}
        {isValid ? (
          <View style={styles.validBanner}>
            <Icon name="checkmark-circle" size={16} color="#16A34A" />
            <Text style={styles.validBannerText}>✓ Valid numeric deduction rates configured</Text>
          </View>
        ) : (
          <View style={styles.errorBanner}>
            <Icon name="alert-circle" size={16} color="#DC2626" />
            <Text style={styles.errorBannerText}>! Please enter valid numeric values for all fields</Text>
          </View>
        )}

        <AppButton
          title="Save Salary Configuration"
          variant="primary"
          size="md"
          style={styles.saveBtn}
          textStyle={styles.saveBtnText}
          disabled={isLoading || Boolean(loadError)}
          onPress={handleSave}
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  segmentedWrap: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 4,
    marginBottom: 16,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 12,
  },
  proRataPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#CCFBF1',
    borderRadius: 8,
    padding: 10,
    gap: 8,
    marginTop: 4,
  },
  proRataText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F766E',
  },
  validBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 8,
    padding: 10,
    gap: 8,
    marginBottom: 16,
  },
  validBannerText: {
    color: '#16A34A',
    fontSize: 12,
    fontWeight: '700',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 8,
    padding: 10,
    gap: 8,
    marginBottom: 16,
  },
  errorBannerText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '700',
  },
  saveBtn: {
    borderRadius: 8,
    paddingVertical: 13,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  loadError: {
    color: '#B91C1C',
    fontSize: 12,
    marginBottom: 10,
  },
  employeeSelectorCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
  },
  selectorHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  selectorTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  empChipsScroll: {
    gap: 8,
    paddingVertical: 4,
  },
  empChip: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    minWidth: 160,
    backgroundColor: '#F8FAFC',
  },
  empChipTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  empChipName: {
    fontSize: 13,
  },
  empChipSub: {
    fontSize: 10,
    marginBottom: 4,
  },
  empChipSalary: {
    fontSize: 11,
    fontWeight: '700',
  },
});

export default SalaryConfigScreen;
