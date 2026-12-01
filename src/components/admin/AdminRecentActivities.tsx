
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useGetAllActivities } from '@/features/admin/useAdminDashboard';
import { colors } from '@/constants/theme';
import { AssignOfficeModal } from './AssignOfficeModal';

const PAGE_SIZE = 10;

interface SelectedEmployee {
  id: string;
  name: string;
  officeids?: string
}

/**
 * Builds a compact list of 0-based page indices with `'ellipsis'` gaps
 * when totalPages exceeds 5 (e.g. [0, 'ellipsis', 2, 3, 4, 'ellipsis', 7]).
 */
function getVisiblePages(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }
  const pages: Array<number | 'ellipsis'> = [0];
  const start = Math.max(1, currentPage - 1);
  const end = Math.min(totalPages - 2, currentPage + 1);

  if (start > 1) pages.push('ellipsis');
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < totalPages - 2) pages.push('ellipsis');

  pages.push(totalPages - 1);
  return pages;
}

export default function AdminRecentActivities() {
  const todayDate = useMemo(
    () => new Date().toISOString().split('T')[0],
    [],
  );
  const [page, setPage] = useState(0);

  const {
    data,
    isLoading,
    isFetching,
    isError,
  } = useGetAllActivities(todayDate, page, PAGE_SIZE);

  const employees = data?.items ?? [];
  const totalItems = data?.totalItems ?? 0;
  const totalPages = data?.totalPages ?? 0;
  const startItem = totalItems === 0 ? 0 : page * PAGE_SIZE + 1;
  const endItem = Math.min((page + 1) * PAGE_SIZE, totalItems);
  const visiblePages = useMemo(
    () => getVisiblePages(page, totalPages),
    [page, totalPages],
  );

  const [selected, setSelected] = useState<SelectedEmployee | null>(null);

  useEffect(() => {
    if (totalPages > 0 && page >= totalPages) {
      setPage(totalPages - 1);
    }
  }, [page, totalPages]);

  if (isLoading) {
    return (
      <View style={styles.messageContainer}>
        <Text style={styles.cell}>Loading recent activities...</Text>
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.messageContainer}>
        <Text style={styles.cell}>
          Failed to load recent activities.
        </Text>
      </View>
    );
  }

  if (employees.length === 0) {
    return (
      <View style={styles.messageContainer}>
        <Text style={styles.cell}>No recent activities found.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.table}>
          {/* ── Header ─────────────────────────────────────────────── */}
          <View style={[styles.row, styles.header]}>
            <Text style={[styles.heading, styles.employeeCol]}>EMPLOYEE</Text>
            <Text style={[styles.heading, styles.statusCol]}>STATUS</Text>
            <Text style={[styles.heading, styles.timeCol]}>PUNCH-IN TIME</Text>
            <Text style={[styles.heading, styles.departmentCol]}>DEPARTMENT</Text>
            <Text style={[styles.heading, styles.actionCol]}>ACTIONS</Text>
          </View>

          {/* ── Rows ───────────────────────────────────────────────── */}
          {
            employees.map((employee) => {
              const statusStyle =
                employee.status === 'ABSENT'
                  ? styles.late
                  : employee.status === 'ON_TIME'
                    ? styles.onTime
                    : styles.permission;
              const statusStyletransparent =
                employee.status === 'ABSENT'
                  ? styles.latetransparent
                  : employee.status === 'ON_TIME'
                    ? styles.onTimetransparent
                    : styles.permissiontransparent;

              return (
                <View
                  key={employee.id}
                  style={[styles.row, styles.dataRow]}
                >
                  {/* Employee */}
                  <View style={[styles.employeeCol, styles.employeeInfo]}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{employee.avatar}</Text>
                    </View>
                    <View style={styles.employeeDetails}>
                      <Text style={styles.employeeName}>{employee.name}</Text>
                      <Text style={styles.employeeId}>Emp ID: #{employee.id}</Text>
                    </View>
                  </View>

                  {/* Status badge */}
                  <View style={styles.statusCol}>
                    <View style={[styles.badge, statusStyletransparent]}>
                      <Text style={[styles.badgeText, statusStyle]}>{employee.status}</Text>
                    </View>
                  </View>

                  {/* Punch-in */}
                  <Text style={[styles.cell, styles.timeCol]}>
                    {employee.punchIn || '---'}
                  </Text>

                  {/* Department */}
                  <Text numberOfLines={1} style={[styles.cell, styles.departmentCol]}>
                    {employee.department}
                  </Text>

                  {/* ── Actions ─────────────────────────────────────── */}
                  <View style={[styles.actionCol, styles.actionCell]}>
                    <Pressable
                      hitSlop={8}
                      onPress={() =>
                        setSelected({ id: employee.id, name: employee.name, officeids: employee.officeId !== undefined ? String(employee.officeId) : undefined })
                      }
                      style={({ pressed }) => [
                        styles.actionBtn,
                        pressed && styles.actionBtnPressed,
                      ]}
                      accessibilityLabel={`Actions for ${employee.name}`}
                    >
                      <Ionicons name="location-outline" size={17} color={colors.primary} />
                    </Pressable>
                  </View>
                </View>
              );
            })}
        </View>
      </ScrollView>

      {/* ── Pagination Bar ────────────────────────────────────────────── */}
      {totalPages > 0 && (
        <View style={styles.paginationBar}>
          <View style={styles.paginationInfoRow}>
            <Text style={styles.paginationInfo}>
              Showing {startItem}–{endItem} of {totalItems}
            </Text>
            {isFetching && !isLoading && (
              <ActivityIndicator size="small" color={colors.primary} />
            )}
          </View>

          <View style={styles.paginationControls}>
            <Pressable
              onPress={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page <= 0 || isFetching}
              style={({ pressed }) => [
                styles.pageBtn,
                (page <= 0 || isFetching) && styles.pageBtnDisabled,
                pressed && page > 0 && !isFetching && styles.pageBtnPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Previous page"
            >
              <Ionicons
                name="chevron-back"
                size={16}
                color={page <= 0 ? '#94A3B8' : '#172554'}
              />
            </Pressable>

            {visiblePages.map((item, idx) =>
              item === 'ellipsis' ? (
                <Text key={`ellipsis-${idx}`} style={styles.ellipsisText}>
                  ...
                </Text>
              ) : (
                <Pressable
                  key={item}
                  onPress={() => setPage(item)}
                  disabled={isFetching || item === page}
                  style={({ pressed }) => [
                    styles.pageBtn,
                    item === page && styles.pageBtnActive,
                    pressed && item !== page && !isFetching && styles.pageBtnPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Page ${item + 1}`}
                  accessibilityState={{ selected: item === page }}
                >
                  <Text
                    style={[
                      styles.pageBtnText,
                      item === page && styles.pageBtnTextActive,
                    ]}
                  >
                    {item + 1}
                  </Text>
                </Pressable>
              ),
            )}

            <Pressable
              onPress={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1 || isFetching}
              style={({ pressed }) => [
                styles.pageBtn,
                (page >= totalPages - 1 || isFetching) && styles.pageBtnDisabled,
                pressed && page < totalPages - 1 && !isFetching && styles.pageBtnPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Next page"
            >
              <Ionicons
                name="chevron-forward"
                size={16}
                color={page >= totalPages - 1 ? '#94A3B8' : '#172554'}
              />
            </Pressable>
          </View>
        </View>
      )}

      {/* ── Assign Office Modal ───────────────────────────────────────── */}
      {
        selected && (
          <AssignOfficeModal
            visible={!!selected}
            employeeId={selected.id}
            employeeName={selected.name}
            officeId={selected.officeids}
            onClose={() => setSelected(null)}
          />
        )
      }
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    flex: 1,
    minWidth: 0,
    alignSelf: 'stretch',
  },

  scrollView: {
    width: '100%',
  },

  scrollContent: {
    flexGrow: 1,
    marginTop: 15,
  },

  messageContainer: {
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },

  employeeDetails: {
    flex: 1,
    minWidth: 0,
  },

  table: {
    width: '100%',
    minWidth: 850,
    backgroundColor: '#EEF2FF',
    borderRadius: 12,
    padding: 6,
    gap: 6,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  header: {
    minHeight: 47,
    paddingHorizontal: 5,
  },

  heading: {
    fontSize: 12,
    fontWeight: '600',
    color: '#172554',
    letterSpacing: 0.4,
  },

  dataRow: {
    minHeight: 55,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 5,
  },

  employeeCol: { width: 190 },
  statusCol: { width: 170 },
  timeCol: { width: 190 },
  departmentCol: { width: 240, paddingRight: 12 },
  actionCol: { width: 55, alignItems: 'center' },

  employeeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#D7F0EF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  avatarText: { fontSize: 17 },

  employeeName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#172554',
  },

  employeeId: {
    fontSize: 10,
    color: '#8B93A1',
    marginTop: 3,
  },

  cell: {
    fontSize: 12,
    color: '#172554',
  },

  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },

  badgeText: {
    fontSize: 10,
    fontWeight: '500',
    textTransform: 'capitalize',
  },

  onTime: { color: colors.primary },
  late: { color: colors.danger },
  permission: { color: colors.textSecondary },

  onTimetransparent: { backgroundColor: colors.primary + '20' },
  latetransparent: { backgroundColor: colors.danger + '20' },
  permissiontransparent: { backgroundColor: colors.textSecondary + '20' },

  actionCell: { justifyContent: 'center' },

  actionBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnPressed: {
    backgroundColor: colors.primary + '30',
  },

  paginationBar: {
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },

  paginationInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  paginationInfo: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '500',
  },

  paginationControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },

  pageBtn: {
    minWidth: 32,
    height: 32,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  pageBtnActive: {
    backgroundColor: colors.primary,
  },

  pageBtnDisabled: {
    opacity: 0.45,
  },

  pageBtnPressed: {
    backgroundColor: colors.primary + '25',
  },

  pageBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#172554',
  },

  pageBtnTextActive: {
    color: '#FFFFFF',
  },

  ellipsisText: {
    fontSize: 12,
    color: colors.textSecondary,
    paddingHorizontal: 4,
  },
});
