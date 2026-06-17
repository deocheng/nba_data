#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Play-by-Play 数据即时保存和数据库导入系统（含数据验证）

更新内容:
- 集成数据验证模块，入库前自动校验
- 改进错误处理和日志记录
- 增加导入统计和质量跟踪
"""

import sys
import os
import json
import logging
import time
import pandas as pd
from datetime import datetime
from typing import List, Dict, Any, Optional, Set, Tuple

# 添加项目路径
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from data_importer.database import DatabaseManager
from data_importer.config import DatabaseConfig
from data_importer.validation import (
    ValidationResult,
    validate_game_id,
    validate_game_metadata,
    validate_pbp_batch,
    validate_game_import,
    check_duplicate_game_ids
)

logger = logging.getLogger(__name__)
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)


class ImportStats:
    """导入统计跟踪"""
    def __init__(self):
        self.total_attempted = 0
        self.successful = 0
        self.failed = 0
        self.skipped_duplicates = 0
        self.validation_errors = 0
        self.validation_warnings = 0
        self.db_errors = 0
        self.file_errors = 0
        self.start_time = datetime.now()

    @property
    def success_rate(self) -> float:
        if self.total_attempted == 0:
            return 0.0
        return self.successful / self.total_attempted

    @property
    def elapsed_seconds(self) -> float:
        return (datetime.now() - self.start_time).total_seconds()

    def to_dict(self) -> Dict[str, Any]:
        return {
            'total_attempted': self.total_attempted,
            'successful': self.successful,
            'failed': self.failed,
            'skipped_duplicates': self.skipped_duplicates,
            'validation_errors': self.validation_errors,
            'validation_warnings': self.validation_warnings,
            'db_errors': self.db_errors,
            'file_errors': self.file_errors,
            'success_rate': f"{self.success_rate:.1%}",
            'elapsed_seconds': self.elapsed_seconds
        }


class PBPDataStorage:
    """Play-by-Play 数据存储管理器 - 即时保存到文件和数据库"""

    def __init__(self,
                 season_end: int = 2026,
                 data_dir: str = None,
                 db_config: DatabaseConfig = None,
                 enable_validation: bool = True):
        """
        初始化存储管理器

        :param season_end: 赛季结束年份
        :param data_dir: 数据存储目录
        :param db_config: 数据库配置
        :param enable_validation: 是否启用数据验证
        """
        self.season_end = season_end
        self.enable_validation = enable_validation

        # 目录设置
        self.base_dir = data_dir or os.path.join(
            os.path.dirname(__file__), '..', 'CSV')
        self.season_dir = os.path.join(self.base_dir, f'{season_end}_season')
        self.pbp_dir = os.path.join(self.season_dir, 'pbp')
        self.imported_dir = os.path.join(self.base_dir, '.imported')

        # 创建目录
        os.makedirs(self.pbp_dir, exist_ok=True)
        os.makedirs(self.imported_dir, exist_ok=True)

        # 进度文件
        self.progress_file = os.path.join(
            self.season_dir, 'full_progress.json')
        self.import_progress_file = os.path.join(
            self.imported_dir, 'import_status.json')

        # 数据库
        self.db_config = db_config or DatabaseConfig()
        self.db_manager = DatabaseManager(self.db_config)

        # 初始化数据库表
        self._init_database_tables()

        # 加载进度
        self.processed_games = self._load_progress(self.progress_file)
        self.imported_games = self._load_progress(self.import_progress_file)

        # 统计
        self.stats = ImportStats()

        logger.info(
            f"PBP存储管理器初始化完成: "
            f"已处理 {len(self.processed_games)} 场, "
            f"已导入 {len(self.imported_games)} 场, "
            f"验证={'启用' if enable_validation else '关闭'}"
        )

    def _init_database_tables(self):
        """初始化必要的数据库表"""
        # 1. Play-by-Play 主表
        pbp_table_columns = {
            'id': 'SERIAL PRIMARY KEY',
            'game_id': 'VARCHAR(50) NOT NULL',
            'season_end': 'INTEGER',
            'period': 'INTEGER',
            'game_clock': 'VARCHAR(20)',
            'visitor_action': 'TEXT',
            'home_action': 'TEXT',
            'visitor_score': 'INTEGER',
            'home_score': 'INTEGER',
            'score_change': 'INTEGER',
            'row_num': 'INTEGER',
            'validation_status': 'VARCHAR(20) DEFAULT "unchecked"',
            'created_at': 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP'
        }
        self.db_manager.create_table(
            'play_by_play', pbp_table_columns, primary_key='id')

        # 2. 游戏元数据表
        game_table_columns = {
            'id': 'SERIAL PRIMARY KEY',
            'game_id': 'VARCHAR(50) UNIQUE NOT NULL',
            'season_end': 'INTEGER',
            'visitor_team': 'VARCHAR(50)',
            'home_team': 'VARCHAR(50)',
            'visitor_score': 'INTEGER',
            'home_score': 'INTEGER',
            'game_date': 'DATE',
            'boxscore_url': 'TEXT',
            'pbp_saved': 'BOOLEAN DEFAULT FALSE',
            'pbp_imported': 'BOOLEAN DEFAULT FALSE',
            'saved_at': 'TIMESTAMP',
            'imported_at': 'TIMESTAMP',
            'validation_errors': 'TEXT',
            'validation_warnings': 'TEXT',
            'created_at': 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP'
        }
        self.db_manager.create_table(
            'game_metadata', game_table_columns, primary_key='id')

        # 创建索引
        try:
            if not self._index_exists('idx_pbp_game_id'):
                self.db_manager.execute(
                    'CREATE INDEX idx_pbp_game_id ON play_by_play(game_id)')
                logger.info("创建索引 idx_pbp_game_id")

            if not self._index_exists('idx_game_metadata_game_id'):
                self.db_manager.execute(
                    'CREATE UNIQUE INDEX idx_game_metadata_game_id '
                    'ON game_metadata(game_id)')
                logger.info("创建索引 idx_game_metadata_game_id")

            if not self._index_exists('idx_pbp_game_period'):
                self.db_manager.execute(
                    'CREATE INDEX idx_pbp_game_period '
                    'ON play_by_play(game_id, period)')
                logger.info("创建索引 idx_pbp_game_period")
        except Exception as e:
            logger.warning(f"创建索引时出错: {e}")

    def _index_exists(self, index_name: str) -> bool:
        """检查索引是否存在"""
        query = """
            SELECT EXISTS (
                SELECT FROM pg_indexes
                WHERE indexname = %s
            )
        """
        result = self.db_manager.fetch_one(query, (index_name,))
        return result[0] if result else False

    def _load_progress(self, file_path: str) -> Set[str]:
        """加载进度文件"""
        if os.path.exists(file_path):
            try:
                with open(file_path, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                    if isinstance(data, list):
                        return set(data)
                    elif isinstance(data, dict):
                        return set(data.get('games', []))
            except Exception as e:
                logger.warning(f"加载进度失败 {file_path}: {e}")
        return set()

    def _save_progress(self, file_path: str, game_set: Set[str]):
        """保存进度"""
        try:
            os.makedirs(os.path.dirname(file_path), exist_ok=True)
            with open(file_path, 'w', encoding='utf-8') as f:
                json.dump(sorted(list(game_set)), f, ensure_ascii=False, indent=2)
        except Exception as e:
            logger.error(f"保存进度失败 {file_path}: {e}")

    def is_game_processed(self, game_id: str) -> bool:
        """检查游戏是否已处理"""
        return game_id in self.processed_games

    def is_game_imported(self, game_id: str) -> bool:
        """检查游戏是否已导入数据库"""
        return game_id in self.imported_games

    def validate_game_data(self, game_info: Dict[str, Any],
                           pbp_data: List[Dict]) -> Tuple[ValidationResult, ValidationResult]:
        """验证比赛数据"""
        if not self.enable_validation:
            return ValidationResult(True), ValidationResult(True)

        meta_result, pbp_result = validate_game_import(game_info, pbp_data)

        # 记录验证结果
        if meta_result.warnings or meta_result.errors:
            logger.warning(
                f"元数据验证 [{game_info.get('game_id', '?')}]: "
                f"{len(meta_result.errors)} 错误, "
                f"{len(meta_result.warnings)} 警告"
            )
            for err in meta_result.errors:
                logger.error(f"  ✗ {err}")
            for warn in meta_result.warnings:
                logger.warning(f"  ⚠ {warn}")

        if pbp_result.warnings or pbp_result.errors:
            logger.warning(
                f"PBP验证 [{game_info.get('game_id', '?')}]: "
                f"{len(pbp_result.errors)} 错误, "
                f"{len(pbp_result.warnings)} 警告"
            )

        if meta_result.errors:
            self.stats.validation_errors += len(meta_result.errors)
        if pbp_result.errors:
            self.stats.validation_errors += len(pbp_result.errors)
        if meta_result.warnings:
            self.stats.validation_warnings += len(meta_result.warnings)
        if pbp_result.warnings:
            self.stats.validation_warnings += len(pbp_result.warnings)

        return meta_result, pbp_result

    def save_game_metadata(self, game_info: Dict[str, Any]) -> bool:
        """
        保存游戏元数据（含验证）

        :param game_info: 游戏信息字典
        :return: 是否成功
        """
        try:
            game_id = game_info.get('game_id')
            if not game_id:
                logger.warning("缺少 game_id，无法保存元数据")
                return False

            # 数据验证
            if self.enable_validation:
                val_result = validate_game_metadata(game_info)
                if val_result.errors:
                    logger.error(
                        f"元数据验证失败 [{game_id}]: {val_result.errors}")
                    # 不阻断导入，仅记录错误
                    self.stats.validation_errors += len(val_result.errors)
                if val_result.warnings:
                    self.stats.validation_warnings += len(val_result.warnings)

            # 处理日期
            game_date = game_info.get('date')
            if pd.isna(game_date) or game_date == 'NaN':
                game_date = None

            metadata = {
                'game_id': game_id,
                'season_end': self.season_end,
                'visitor_team': str(game_info.get('visitor_team', '')),
                'home_team': str(game_info.get('home_team', '')),
                'visitor_score': (
                    int(game_info.get('visitor_score'))
                    if (game_info.get('visitor_score') is not None
                        and not pd.isna(game_info.get('visitor_score')))
                    else None
                ),
                'home_score': (
                    int(game_info.get('home_score'))
                    if (game_info.get('home_score') is not None
                        and not pd.isna(game_info.get('home_score')))
                    else None
                ),
                'game_date': game_date,
                'boxscore_url': str(game_info.get('boxscore_url', ''))
            }

            # 检查是否已存在
            existing = self.db_manager.fetch_one(
                "SELECT id FROM game_metadata WHERE game_id = %s",
                (game_id,)
            )

            validation_json = json.dumps(
                {'errors': val_result.errors, 'warnings': val_result.warnings}
            ) if self.enable_validation else '{}'

            if existing:
                update_query = """
                    UPDATE game_metadata
                    SET visitor_team = %s, home_team = %s,
                        visitor_score = %s, home_score = %s,
                        game_date = %s, boxscore_url = %s,
                        validation_errors = %s, validation_warnings = %s,
                        saved_at = CURRENT_TIMESTAMP
                    WHERE game_id = %s
                """
                self.db_manager.execute(update_query, (
                    metadata['visitor_team'], metadata['home_team'],
                    metadata['visitor_score'], metadata['home_score'],
                    metadata['game_date'], metadata['boxscore_url'],
                    json.dumps(val_result.errors) if self.enable_validation else '[]',
                    json.dumps(val_result.warnings) if self.enable_validation else '[]',
                    game_id
                ))
            else:
                insert_query = """
                    INSERT INTO game_metadata
                    (game_id, season_end, visitor_team, home_team,
                     visitor_score, home_score, game_date, boxscore_url,
                     validation_errors, validation_warnings, saved_at)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, CURRENT_TIMESTAMP)
                """
                self.db_manager.execute(insert_query, (
                    game_id, metadata['season_end'],
                    metadata['visitor_team'], metadata['home_team'],
                    metadata['visitor_score'], metadata['home_score'],
                    metadata['game_date'], metadata['boxscore_url'],
                    json.dumps(val_result.errors) if self.enable_validation else '[]',
                    json.dumps(val_result.warnings) if self.enable_validation else '[]'
                ))

            logger.info(f"游戏元数据保存成功: {game_id}")
            return True

        except Exception as e:
            logger.error(f"保存游戏元数据失败 [{game_info.get('game_id', '?')}]: {e}")
            self.stats.db_errors += 1
            import traceback
            traceback.print_exc()
            return False

    def save_pbp_data(self, game_id: str, pbp_data: List[Dict]) -> str:
        """
        即时保存 Play-by-Play 数据到 JSON 文件

        :param game_id: 游戏 ID
        :param pbp_data: PBP 数据列表
        :return: 保存的文件路径
        """
        try:
            # 保存到 JSON
            json_file = os.path.join(self.pbp_dir, f"{game_id}_pbp.json")
            with open(json_file, 'w', encoding='utf-8') as f:
                json.dump(pbp_data, f, ensure_ascii=False, indent=2)

            # 更新进度
            self.processed_games.add(game_id)
            self._save_progress(self.progress_file, self.processed_games)

            # 更新数据库状态
            existing = self.db_manager.fetch_one(
                "SELECT id FROM game_metadata WHERE game_id = %s",
                (game_id,)
            )

            if existing:
                self.db_manager.execute(
                    "UPDATE game_metadata SET pbp_saved = TRUE, "
                    "saved_at = CURRENT_TIMESTAMP WHERE game_id = %s",
                    (game_id,)
                )

            logger.info(
                f"PBP 数据保存成功: {game_id} "
                f"({len(pbp_data)} 条记录) -> {json_file}")
            return json_file

        except Exception as e:
            logger.error(f"保存 PBP 数据失败 {game_id}: {e}")
            self.stats.file_errors += 1
            import traceback
            traceback.print_exc()
            return ""

    def import_pbp_to_database(self, game_id: str,
                               pbp_data: List[Dict]) -> int:
        """
        即时导入 Play-by-Play 数据到数据库

        :param game_id: 游戏 ID
        :param pbp_data: PBP 数据列表
        :return: 导入的记录数
        """
        try:
            if not pbp_data:
                logger.warning(f"没有 PBP 数据可导入: {game_id}")
                return 0

            # PBP数据验证
            if self.enable_validation:
                pbp_result = validate_pbp_batch(pbp_data, game_id)
                if pbp_result.errors:
                    logger.error(
                        f"PBP验证失败 [{game_id}]: {pbp_result.errors}")
                    # 仍然导入，但记录验证错误
                    self.stats.validation_errors += len(pbp_result.errors)
                if pbp_result.warnings:
                    self.stats.validation_warnings += len(pbp_result.warnings)

            # 转换数据
            records = []
            for idx, row_data in enumerate(pbp_data):
                cells = (
                    row_data.get('cells', [])
                    if isinstance(row_data, dict) else row_data
                )

                if len(cells) >= 6:
                    period_str = cells[0] if idx > 0 else ''
                    visitor_action = cells[1] if len(cells) > 1 else ''
                    score_str = cells[3] if len(cells) > 3 else ''
                    home_action = cells[5] if len(cells) > 5 else ''

                    # 解析比分
                    visitor_score = None
                    home_score = None
                    if '-' in str(score_str):
                        parts = str(score_str).split('-')
                        if len(parts) == 2:
                            try:
                                visitor_score = int(parts[0].strip())
                                home_score = int(parts[1].strip())
                            except (ValueError, TypeError):
                                pass

                    records.append({
                        'game_id': game_id,
                        'season_end': self.season_end,
                        'period': self._parse_period(period_str),
                        'game_clock': (
                            cells[0] if len(cells) > 0 and idx > 0 else ''
                        ),
                        'visitor_action': visitor_action,
                        'home_action': home_action,
                        'visitor_score': visitor_score,
                        'home_score': home_score,
                        'score_change': None,
                        'row_num': (
                            row_data.get('row', idx)
                            if isinstance(row_data, dict) else idx
                        ),
                        'validation_status': (
                            'valid' if pbp_result.is_valid else 'warning'
                        ) if self.enable_validation else 'unchecked'
                    })

            if not records:
                logger.warning(f"没有有效的 PBP 记录可导入: {game_id}")
                return 0

            # 删除已存在的记录（避免重复）
            self.db_manager.execute(
                "DELETE FROM play_by_play WHERE game_id = %s",
                (game_id,)
            )

            # 插入新记录
            inserted = self.db_manager.insert_data(
                'play_by_play', records, batch_size=100)

            # 更新导入进度
            self.imported_games.add(game_id)
            self._save_progress(
                self.import_progress_file, self.imported_games)

            # 更新数据库状态
            existing = self.db_manager.fetch_one(
                "SELECT id FROM game_metadata WHERE game_id = %s",
                (game_id,)
            )
            if existing:
                self.db_manager.execute(
                    "UPDATE game_metadata SET pbp_imported = TRUE, "
                    "imported_at = CURRENT_TIMESTAMP WHERE game_id = %s",
                    (game_id,)
                )

            logger.info(
                f"PBP 数据导入数据库成功: {game_id} ({inserted} 条记录)")
            return inserted

        except Exception as e:
            logger.error(f"导入 PBP 数据到数据库失败 {game_id}: {e}")
            self.stats.db_errors += 1
            import traceback
            traceback.print_exc()
            return 0

    def _parse_period(self, period_str: str) -> Optional[int]:
        """解析节次"""
        if not period_str:
            return None

        period_str = str(period_str).strip()

        period_map = {
            '1': 1, '2': 2, '3': 3, '4': 4,
            'Q1': 1, 'Q2': 2, 'Q3': 3, 'Q4': 4,
            'OT1': 5, 'OT2': 6, 'OT3': 7, 'OT4': 8,
            'OT': 5
        }

        if period_str in period_map:
            return period_map[period_str]

        import re
        match = re.search(r'\d+', period_str)
        if match:
            num = int(match.group())
            if 1 <= num <= 4:
                return num
            elif num > 0:
                return 4 + num

        return None

    def process_single_game(self, game_info: Dict[str, Any],
                            pbp_data: List[Dict]) -> Dict[str, Any]:
        """
        完整处理单个比赛：验证 → 保存 → 导入

        :param game_info: 游戏信息
        :param pbp_data: PBP 数据
        :return: 处理结果
        """
        self.stats.total_attempted += 1

        game_id = game_info.get('game_id')
        if not game_id:
            game_id = (
                game_info.get('boxscore_url', '')
                .split('/')[-1].replace('.html', '')
            )

        if not game_id:
            self.stats.failed += 1
            return {'success': False, 'error': '缺少 game_id'}

        # 检查重复
        if self.is_game_imported(game_id):
            self.stats.skipped_duplicates += 1
            logger.info(f"跳过重复比赛: {game_id}")
            return {
                'game_id': game_id,
                'success': True,
                'skipped': True,
                'reason': 'already_imported'
            }

        result = {
            'game_id': game_id,
            'success': False,
            'metadata_saved': False,
            'file_saved': False,
            'db_imported': False,
            'skipped': False,
            'validation': {},
            'errors': [],
            'records_saved': 0,
            'records_imported': 0
        }

        # 0. 数据验证
        if self.enable_validation:
            meta_val, pbp_val = self.validate_game_data(
                game_info, pbp_data)
            result['validation'] = {
                'metadata': {
                    'valid': meta_val.is_valid,
                    'errors': meta_val.errors,
                    'warnings': meta_val.warnings
                },
                'pbp': {
                    'valid': pbp_val.is_valid,
                    'errors': pbp_val.errors,
                    'warnings': pbp_val.warnings
                }
            }

            # 验证错误不阻止导入，但记录
            if meta_val.errors:
                result['errors'].extend(
                    [f"元数据: {e}" for e in meta_val.errors])
            if pbp_val.errors:
                result['errors'].extend(
                    [f"PBP: {e}" for e in pbp_val.errors])

        # 1. 保存元数据
        try:
            game_info['game_id'] = game_id
            result['metadata_saved'] = self.save_game_metadata(game_info)
        except Exception as e:
            result['errors'].append(f"元数据保存失败: {e}")

        # 2. 保存到文件
        try:
            saved_file = self.save_pbp_data(game_id, pbp_data)
            result['file_saved'] = bool(saved_file)
            result['records_saved'] = len(pbp_data) if saved_file else 0
        except Exception as e:
            result['errors'].append(f"文件保存失败: {e}")

        # 3. 导入到数据库
        try:
            imported_count = self.import_pbp_to_database(
                game_id, pbp_data)
            result['db_imported'] = imported_count > 0
            result['records_imported'] = imported_count
        except Exception as e:
            result['errors'].append(f"数据库导入失败: {e}")

        result['success'] = result['file_saved'] or result['db_imported']

        if result['success']:
            self.stats.successful += 1
        else:
            self.stats.failed += 1

        return result

    def get_import_summary(self) -> Dict[str, Any]:
        """获取导入摘要"""
        try:
            total_games_result = self.db_manager.fetch_one(
                "SELECT COUNT(*) FROM game_metadata"
            )
            total_games = total_games_result[0] if total_games_result else 0

            pbp_saved_result = self.db_manager.fetch_one(
                "SELECT COUNT(*) FROM game_metadata WHERE pbp_saved = TRUE"
            )
            pbp_saved = pbp_saved_result[0] if pbp_saved_result else 0

            pbp_imported_result = self.db_manager.fetch_one(
                "SELECT COUNT(*) FROM game_metadata WHERE pbp_imported = TRUE"
            )
            pbp_imported = pbp_imported_result[0] if pbp_imported_result else 0

            pbp_records_result = self.db_manager.fetch_one(
                "SELECT COUNT(*) FROM play_by_play"
            )
            pbp_records = pbp_records_result[0] if pbp_records_result else 0

            # 验证统计
            errors_result = self.db_manager.fetch_one(
                "SELECT COUNT(*) FROM game_metadata "
                "WHERE validation_errors IS NOT NULL "
                "AND validation_errors != '[]'"
            )
            validation_issues = errors_result[0] if errors_result else 0

            return {
                'total_games': total_games,
                'pbp_saved': pbp_saved,
                'pbp_imported': pbp_imported,
                'pbp_records': pbp_records,
                'validation_issues': validation_issues,
                'stats': self.stats.to_dict()
            }
        except Exception as e:
            logger.error(f"获取导入摘要失败: {e}")
            import traceback
            traceback.print_exc()
            return {
                'total_games': 0,
                'pbp_saved': 0,
                'pbp_imported': 0,
                'pbp_records': 0,
                'validation_issues': 0,
                'stats': self.stats.to_dict(),
                'error': str(e)
            }

    def get_validation_report(self) -> Dict[str, Any]:
        """获取验证报告"""
        try:
            cursor = self.db_manager.conn.cursor()

            # 按比赛统计验证错误
            cursor.execute("""
                SELECT
                    COUNT(*) as total_games,
                    COUNT(*) FILTER (WHERE validation_errors != '[]'
                        OR validation_warnings != '[]') as games_with_issues
                FROM game_metadata
                WHERE validation_errors IS NOT NULL
            """)
            row = cursor.fetchone()

            report = {
                'total_games_with_validation': row[0] if row else 0,
                'games_with_issues': row[1] if row else 0,
                'stats': self.stats.to_dict()
            }

            return report
        except Exception as e:
            logger.error(f"获取验证报告失败: {e}")
            return {'error': str(e)}

    def close(self):
        """关闭资源"""
        # 记录最终统计
        logger.info(
            f"PBP存储管理器关闭: "
            f"成功 {self.stats.successful}/{self.stats.total_attempted} "
            f"({self.stats.success_rate:.1%}), "
            f"验证错误 {self.stats.validation_errors}, "
            f"验证警告 {self.stats.validation_warnings}"
        )
        self.db_manager.close()


# 全局实例
_pbp_storage = None


def get_pbp_storage(season_end: int = 2026, **kwargs) -> PBPDataStorage:
    """获取 PBP 存储管理器单例"""
    global _pbp_storage
    if _pbp_storage is None:
        _pbp_storage = PBPDataStorage(season_end=season_end, **kwargs)
    return _pbp_storage


if __name__ == "__main__":
    # 测试
    storage = PBPDataStorage(enable_validation=True)
    summary = storage.get_import_summary()
    print("导入摘要:", json.dumps(summary, indent=2, ensure_ascii=False))
    storage.close()
