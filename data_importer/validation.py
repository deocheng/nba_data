#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
PBP数据验证模块

在数据入库前验证数据的完整性和准确性，防止脏数据进入数据库。
"""

import re
import logging
from typing import Dict, List, Any, Tuple, Optional
from datetime import datetime, date

logger = logging.getLogger(__name__)


class ValidationResult:
    """验证结果"""
    def __init__(self, is_valid: bool = True, errors: List[str] = None,
                 warnings: List[str] = None):
        self.is_valid = is_valid
        self.errors = errors or []
        self.warnings = warnings or []

    def add_error(self, msg: str):
        self.errors.append(msg)
        self.is_valid = False

    def add_warning(self, msg: str):
        self.warnings.append(msg)

    def merge(self, other: 'ValidationResult'):
        self.errors.extend(other.errors)
        self.warnings.extend(other.warnings)
        if other.errors:
            self.is_valid = False

    def __repr__(self):
        return f"ValidationResult(valid={self.is_valid}, errors={len(self.errors)}, warnings={len(self.warnings)})"


# ─── Game ID 验证 ────────────────────────────────────────────────

def validate_game_id(game_id: Any) -> ValidationResult:
    """
    验证比赛ID格式
    
    支持的格式:
    - 8位数字: 常规赛ID (如 22500001)
    - 9-10位数字: 季后赛ID (如 42500101)
    - BR格式: YYYYMMDD0TEAM (如 202604010CHI)
    """
    result = ValidationResult()

    if game_id is None:
        result.add_error("game_id 为空")
        return result

    gid = str(game_id).strip()

    # 纯数字格式 (8-10位)
    if re.match(r'^\d{8,10}$', gid):
        # 验证8位格式: 2YYxxxxxx 或 4YYxxxxx
        if len(gid) == 8:
            prefix = int(gid[0])
            year = int(gid[1:4])
            if prefix not in (2, 4):
                result.add_error(f"无效的Game ID前缀: {prefix} (期望 2/4)")
            if year < 1946 or year > 2099:
                result.add_warning(f"Game ID年份异常: {year}")
        return result

    # BR格式: YYYYMMDD0TEAM
    if re.match(r'^\d{8}0[A-Z]{3,4}$', gid):
        date_part = gid[:8]
        try:
            datetime.strptime(date_part, '%Y%m%d')
        except ValueError:
            result.add_error(f"无效的日期部分: {date_part}")
        return result

    # 未知格式
    result.add_warning(f"未识别的Game ID格式: {gid}")
    return result


# ─── Game 元数据验证 ──────────────────────────────────────────────

def validate_game_metadata(metadata: Dict[str, Any]) -> ValidationResult:
    """
    验证比赛元数据
    
    检查项:
    - 必需字段是否存在
    - 分数是否合法
    - 日期是否在合理范围内
    """
    result = ValidationResult()

    # 必需字段检查
    required_fields = ['game_id', 'visitor_team', 'home_team']
    for field in required_fields:
        if not metadata.get(field):
            result.add_error(f"缺少必需字段: {field}")

    # Game ID验证
    game_id = metadata.get('game_id', '')
    if game_id:
        result.merge(validate_game_id(game_id))

    # 球队名称验证
    for team_key, team_label in [('visitor_team', '客队'), ('home_team', '主队')]:
        team = str(metadata.get(team_key, ''))
        if team and team.lower() in ('nan', 'none', ''):
            result.add_error(f"{team_label}名称为空或无效")
        elif team and len(team) > 50:
            result.add_warning(f"{team_label}名称过长: {team[:30]}...")

    # 分数验证
    for score_key, score_label in [('visitor_score', '客队得分'), ('home_score', '主队得分')]:
        score = metadata.get(score_key)
        if score is not None:
            try:
                score_val = int(score)
                if score_val < 0:
                    result.add_error(f"{score_label}不能为负数: {score_val}")
                elif score_val > 200:
                    result.add_warning(f"{score_label}异常偏高: {score_val}")
                elif score_val == 0:
                    result.add_warning(f"{score_label}为0，可能数据不完整")
            except (ValueError, TypeError):
                result.add_warning(f"{score_label}不是有效的整数: {score}")

    # 日期验证
    game_date = metadata.get('game_date')
    if game_date is not None:
        try:
            if isinstance(game_date, str) and game_date.lower() not in ('nan', 'none', ''):
                parsed_date = datetime.strptime(game_date[:10], '%Y-%m-%d').date()
                if parsed_date.year < 1946:
                    result.add_warning(f"比赛日期早于NBA成立(1946): {parsed_date}")
                elif parsed_date > date.today():
                    result.add_warning(f"比赛日期在未来: {parsed_date}")
        except (ValueError, TypeError):
            result.add_warning(f"无效的比赛日期: {game_date}")

    return result


# ─── PBP 数据验证 ─────────────────────────────────────────────────

def validate_pbp_record(record: Dict[str, Any], index: int = 0) -> ValidationResult:
    """
    验证单条PBP记录
    
    检查项:
    - 必需字段存在
    - 比分一致性
    - 数据类型正确
    """
    result = ValidationResult()

    # 必需字段
    if not record.get('game_id'):
        result.add_error(f"记录 {index}: 缺少 game_id")

    # 节次验证
    period = record.get('period')
    if period is not None:
        try:
            period_val = int(period)
            if period_val < 0:
                result.add_error(f"记录 {index}: period 不能为负数: {period_val}")
            elif period_val > 10:
                result.add_warning(f"记录 {index}: period 异常大: {period_val}")
        except (ValueError, TypeError):
            result.add_warning(f"记录 {index}: 无效的 period 值: {period}")

    # 比分验证
    visitor_score = record.get('visitor_score')
    home_score = record.get('home_score')

    if visitor_score is not None:
        try:
            vs = int(visitor_score)
            if vs < 0:
                result.add_error(f"记录 {index}: 客队得分不能为负: {vs}")
            elif vs > 200:
                result.add_warning(f"记录 {index}: 客队得分异常高: {vs}")
        except (ValueError, TypeError):
            pass

    if home_score is not None:
        try:
            hs = int(home_score)
            if hs < 0:
                result.add_error(f"记录 {index}: 主队得分不能为负: {hs}")
            elif hs > 200:
                result.add_warning(f"记录 {index}: 主队得分异常高: {hs}")
        except (ValueError, TypeError):
            pass

    # 比分一致性: 同一场比赛中比分应该单调递增或持平
    # (此检查需要在批量验证中进行)

    return result


def validate_pbp_batch(records: List[Dict], game_id: str = "") -> ValidationResult:
    """
    批量验证PBP数据
    
    检查项:
    - 总体记录数是否合理
    - 比分单调性
    - 节次顺序
    """
    result = ValidationResult()

    if not records:
        result.add_warning(f"比赛 {game_id}: PBP数据为空")
        return result

    # 记录数检查
    if len(records) < 20:
        result.add_warning(f"比赛 {game_id}: PBP记录数偏少 ({len(records)})")
    elif len(records) > 2000:
        result.add_warning(f"比赛 {game_id}: PBP记录数偏多 ({len(records)})")

    # 逐条验证
    valid_records = []
    for i, record in enumerate(records):
        rec_result = validate_pbp_record(record, i)
        result.merge(rec_result)
        if rec_result.is_valid:
            valid_records.append(record)

    # 比分单调性检查
    prev_v_score = -1
    prev_h_score = -1
    score_anomalies = 0

    for i, record in enumerate(records):
        vs = record.get('visitor_score')
        hs = record.get('home_score')

        if vs is not None and hs is not None:
            try:
                vs_int = int(vs)
                hs_int = int(hs)

                # 检查是否有离谱的跳跃（单次超过5分增长）
                if prev_v_score >= 0 and abs(vs_int - prev_v_score) > 5:
                    score_anomalies += 1
                if prev_h_score >= 0 and abs(hs_int - prev_h_score) > 5:
                    score_anomalies += 1

                prev_v_score = vs_int
                prev_h_score = hs_int
            except (ValueError, TypeError):
                pass

    if score_anomalies > len(records) * 0.3:
        result.add_warning(
            f"比赛 {game_id}: 比分跳跃异常较多 ({score_anomalies}/{len(records)})"
        )

    # 节次顺序检查
    prev_period = 0
    period_resets = 0
    for record in records:
        period = record.get('period')
        if period is not None:
            try:
                period_int = int(period)
                if period_int < prev_period:
                    period_resets += 1
                prev_period = period_int
            except (ValueError, TypeError):
                pass

    # 正常的节次切换次数(常规赛最多4节, 加时额外)
    expected_resets = 3  # Q1→Q2, Q2→Q3, Q3→Q4
    if period_resets != expected_resets:
        result.add_warning(
            f"比赛 {game_id}: 节次切换次数异常 "
            f"(期望≈{expected_resets}, 实际={period_resets})"
        )

    return result


# ─── 数据去重验证 ────────────────────────────────────────────────

def check_duplicate_game_ids(game_ids: List[str]) -> Dict[str, int]:
    """
    检查重复的Game ID
    
    :param game_ids: Game ID列表
    :return: {game_id: count} 重复的ID及出现次数
    """
    from collections import Counter
    counts = Counter(game_ids)
    return {k: v for k, v in counts.items() if v > 1}


# ─── 综合验证 ────────────────────────────────────────────────────

def validate_game_import(game_info: Dict[str, Any],
                         pbp_data: List[Dict]) -> Tuple[ValidationResult, ValidationResult]:
    """
    综合验证比赛导入数据
    
    :param game_info: 比赛元数据
    :param pbp_data: PBP数据列表
    :return: (metadata_result, pbp_result)
    """
    metadata_result = validate_game_metadata(game_info)
    pbp_result = validate_pbp_batch(pbp_data, game_info.get('game_id', ''))

    # 交叉验证：元数据中的分数应与PBP最后一条记录的分数一致
    if pbp_data and pbp_result.is_valid:
        last_record = pbp_data[-1]
        final_home = last_record.get('home_score')
        final_visitor = last_record.get('visitor_score')

        meta_home = game_info.get('home_score')
        meta_visitor = game_info.get('visitor_score')

        if (final_home is not None and meta_home is not None and
                int(final_home) != int(meta_home)):
            metadata_result.add_warning(
                f"最终比分不一致: PBP={final_home}-{final_visitor}, "
                f"元数据={meta_home}-{meta_visitor}"
            )

    return metadata_result, pbp_result
