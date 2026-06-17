#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
API 参数验证模块

提供统一的请求参数验证功能，确保输入数据的合法性。
"""

from typing import Dict, List, Any, Optional, Set, Union
import re


class ValidateError(Exception):
    """参数验证错误"""
    def __init__(self, message: str, field: str = None, code: int = 422):
        self.message = message
        self.field = field
        self.code = code
        super().__init__(self.message)


def validate_required_params(params: Dict[str, Any],
                             required_fields: List[str],
                             context: str = "") -> None:
    """
    验证必需的请求参数
    
    :param params: 请求参数字典
    :param required_fields: 必需参数列表
    :param context: 错误上下文
    :raises ValidateError: 如果缺少必需参数
    
    示例:
        validate_required_params(request.args, ['season', 'team_id'])
    """
    missing = []
    for field in required_fields:
        if field not in params or not str(params[field]).strip():
            missing.append(field)

    if missing:
        ctx = f"{context}: " if context else ""
        raise ValidateError(
            f"{ctx}缺少必需参数: {', '.join(missing)}",
            field=missing[0],
            code=400
        )


def validate_season_format(season: str) -> bool:
    """
    验证赛季格式是否合法
    
    支持的格式:
    - "2025-26" (URL参数格式)
    - "2025-2026" (数据库存储格式)
    
    :param season: 赛季字符串
    :return: 是否合法
    """
    pattern = r'^\d{4}-\d{2,4}$'
    return bool(re.match(pattern, str(season)))


def normalize_season(season: str) -> str:
    """
    标准化赛季格式到数据库存储格式
    
    "2025-26" -> "2025-2026"
    "2025-2026" -> "2025-2026" (保持不变)
    
    :param season: 赛季字符串
    :return: 标准化的赛季字符串
    :raises ValidateError: 如果格式不合法
    """
    if not season:
        return season

    parts = str(season).split('-')
    if len(parts) == 2 and len(parts[0]) == 4:
        if len(parts[1]) == 2:
            return f"{parts[0]}-20{parts[1]}"
        elif len(parts[1]) == 4:
            return str(season)
        else:
            raise ValidateError(f"无效的赛季格式: {season}", field="season", code=400)

    raise ValidateError(f"无效的赛季格式: {season}", field="season", code=400)


def validate_team_id(team_id: str) -> str:
    """
    验证并标准化球队ID
    
    球队ID应为3个大写字母缩写
    
    :param team_id: 球队ID
    :return: 标准化后的球队ID（大写）
    :raises ValidateError: 如果格式不合法
    """
    if not team_id or not str(team_id).strip():
        raise ValidateError("球队ID不能为空", field="team_id", code=400)

    tid = str(team_id).strip().upper()

    if not re.match(r'^[A-Z]{2,3}$', tid):
        raise ValidateError(
            f"无效的球队ID格式: {team_id}，应为2-3个大写字母",
            field="team_id",
            code=400
        )

    return tid


def validate_game_id(game_id: str) -> str:
    """
    验证比赛ID格式
    
    比赛ID应为8位数字（常规赛）或9位数字（季后赛）
    
    :param game_id: 比赛ID
    :return: 验证后的比赛ID
    :raises ValidateError: 如果格式不合法
    """
    gid = str(game_id).strip()
    if not re.match(r'^\d{8,10}$', gid):
        raise ValidateError(
            f"无效的比赛ID格式: {game_id}，应为8-10位数字",
            field="game_id",
            code=400
        )
    return gid


def validate_pagination(page: Any = 1, per_page: Any = 20) -> tuple:
    """
    验证分页参数
    
    :param page: 页码
    :param per_page: 每页数量
    :return: (page_int, per_page_int, offset)
    :raises ValidateError: 如果参数不合法
    """
    try:
        page_int = max(1, int(page))
    except (ValueError, TypeError):
        page_int = 1

    try:
        per_page_int = max(1, min(100, int(per_page)))
    except (ValueError, TypeError):
        per_page_int = 20

    offset = (page_int - 1) * per_page_int

    return page_int, per_page_int, offset


def validate_numeric(value: Any, field_name: str,
                     min_val: Optional[float] = None,
                     max_val: Optional[float] = None) -> float:
    """
    验证数值参数
    
    :param value: 数值
    :param field_name: 字段名（用于错误消息）
    :param min_val: 最小值（可选）
    :param max_val: 最大值（可选）
    :return: 验证后的数值
    :raises ValidateError: 如果不合法
    """
    try:
        result = float(value)
    except (ValueError, TypeError):
        raise ValidateError(
            f"参数 {field_name} 必须为数值，实际值: {value}",
            field=field_name,
            code=400
        )

    if min_val is not None and result < min_val:
        raise ValidateError(
            f"参数 {field_name} 不能小于 {min_val}，实际值: {result}",
            field=field_name,
            code=400
        )

    if max_val is not None and result > max_val:
        raise ValidateError(
            f"参数 {field_name} 不能大于 {max_val}，实际值: {result}",
            field=field_name,
            code=400
        )

    return result
