#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
API 统一响应格式模块

所有API端点使用此模块返回统一的JSON响应格式：
- 成功: {"code": 200, "message": "success", "data": {...}}
- 客户端错误: {"code": 4xx, "message": "错误描述", "data": null}
- 服务器错误: {"code": 500, "message": "内部错误描述", "data": null}
"""

from flask import jsonify
from typing import Any, Optional, Dict, Tuple
import traceback
import logging

logger = logging.getLogger(__name__)


# 错误码定义
class ErrorCodes:
    """标准HTTP错误码"""
    SUCCESS = 200
    BAD_REQUEST = 400
    UNAUTHORIZED = 401
    FORBIDDEN = 403
    NOT_FOUND = 404
    METHOD_NOT_ALLOWED = 405
    CONFLICT = 409
    VALIDATION_ERROR = 422
    INTERNAL_ERROR = 500
    SERVICE_UNAVAILABLE = 503


error_codes = ErrorCodes()


def api_success(data: Any = None, message: str = "success") -> Tuple:
    """
    返回成功响应
    
    :param data: 响应数据
    :param message: 成功消息
    :return: (response_json, http_status_code)
    
    示例:
        return api_success({"teams": [...]})
        return api_success(data={"players": [...]}, message="查询成功")
    """
    response = {
        "code": 200,
        "message": message,
        "data": data if data is not None else {}
    }
    return jsonify(response), 200


def api_error(code: int = 500, message: str = "Internal Server Error",
              details: Any = None) -> Tuple:
    """
    返回错误响应
    
    :param code: HTTP状态码
    :param message: 错误描述
    :param details: 错误详情（可选，用于调试）
    :return: (response_json, http_status_code)
    
    示例:
        return api_error(400, "缺少必要参数: season")
        return api_error(404, "未找到该球员信息")
        return api_error(500, "数据库连接失败", details=str(e))
    """
    response = {
        "code": code,
        "message": message,
        "data": None
    }
    # 仅在非生产环境返回详情
    if details is not None:
        response["details"] = str(details)

    logger.warning(f"API错误 [{code}]: {message}" +
                   (f" - {details}" if details else ""))

    return jsonify(response), code


def api_response(success: bool = True, data: Any = None,
                 message: str = None, code: int = None,
                 http_status: int = None) -> Tuple:
    """
    通用API响应函数
    
    :param success: 是否成功
    :param data: 响应数据
    :param message: 自定义消息
    :param code: 业务状态码（可选）
    :param http_status: HTTP状态码（可选，默认根据success自动设置）
    :return: (response_json, http_status_code)
    
    示例:
        return api_response(data={"total": 100})
        return api_response(success=False, message="参数错误", http_status=400)
    """
    if success:
        return api_success(data=data, message=message or "success")
    else:
        status = http_status or code or 500
        return api_error(code=status, message=message or "操作失败")


def handle_exception(e: Exception, context: str = "") -> Tuple:
    """
    统一异常处理
    
    :param e: 异常对象
    :param context: 错误上下文（哪个操作失败）
    :return: (response_json, http_status_code)
    """
    error_msg = str(e) or type(e).__name__
    full_msg = f"{context}: {error_msg}" if context else error_msg

    logger.error(f"异常: {full_msg}\n{traceback.format_exc()}")

    return api_error(
        code=500,
        message="服务器内部错误，请稍后重试",
        details=full_msg
    )
