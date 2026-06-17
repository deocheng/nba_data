#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
数据质量检查和验证工具

定期检查数据库中的数据完整性和准确性，生成数据质量报告。
"""

import sys
import os
import json
import logging
from datetime import datetime
from typing import Dict, List, Any, Optional, Tuple
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

try:
    import psycopg2
    from psycopg2 import sql
except ImportError:
    psycopg2 = None

logger = logging.getLogger(__name__)
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)

DB_CONFIG = {
    'dbname': 'nba',
    'user': 'postgres',
    'password': 'postgres',
    'host': 'localhost',
    'port': '5433'
}


class DataQualityChecker:
    """数据质量检查器"""

    def __init__(self, db_config: Dict = None):
        self.db_config = db_config or DB_CONFIG
        self.conn = None
        self.results = {
            'timestamp': datetime.now().isoformat(),
            'checks': [],
            'summary': {
                'total_checks': 0,
                'passed': 0,
                'warnings': 0,
                'errors': 0
            }
        }

    def connect(self) -> bool:
        """连接数据库"""
        if psycopg2 is None:
            logger.error("psycopg2 未安装")
            return False
        try:
            self.conn = psycopg2.connect(**self.db_config)
            logger.info("数据库连接成功")
            return True
        except Exception as e:
            logger.error(f"数据库连接失败: {e}")
            return False

    def close(self):
        """关闭连接"""
        if self.conn:
            self.conn.close()

    def _add_check(self, name: str, status: str, message: str,
                   details: Any = None) -> None:
        """添加检查结果"""
        check = {
            'name': name,
            'status': status,  # 'pass', 'warning', 'error'
            'message': message,
            'details': details,
            'timestamp': datetime.now().isoformat()
        }
        self.results['checks'].append(check)
        self.results['summary']['total_checks'] += 1
        if status == 'pass':
            self.results['summary']['passed'] += 1
        elif status == 'warning':
            self.results['summary']['warnings'] += 1
        elif status == 'error':
            self.results['summary']['errors'] += 1

        icon = {'pass': '✓', 'warning': '⚠', 'error': '✗'}[status]
        logger.info(f"{icon} {name}: {message}")

    def check_table_exists(self, table_name: str) -> bool:
        """检查表是否存在"""
        cursor = self.conn.cursor()
        cursor.execute("""
            SELECT EXISTS (
                SELECT FROM information_schema.tables
                WHERE table_schema = 'public'
                AND table_name = %s
            )
        """, (table_name,))
        return cursor.fetchone()[0]

    def check_column_exists(self, table_name: str, column_name: str) -> bool:
        """检查列是否存在"""
        cursor = self.conn.cursor()
        cursor.execute("""
            SELECT EXISTS (
                SELECT FROM information_schema.columns
                WHERE table_schema = 'public'
                AND table_name = %s
                AND column_name = %s
            )
        """, (table_name, column_name))
        return cursor.fetchone()[0]

    def run_all_checks(self) -> Dict[str, Any]:
        """执行所有质量检查"""
        if not self.connect():
            return self.results

        logger.info("=" * 60)
        logger.info("开始执行数据质量检查...")
        logger.info("=" * 60)

        # 1. 表结构完整性检查
        self._check_tables_exist()

        # 2. 数据行数检查
        self._check_row_counts()

        # 3. 空值检查
        self._check_null_values()

        # 4. 数据范围检查
        self._check_value_ranges()

        # 5. 重复数据检查
        self._check_duplicates()

        # 6. 数据一致性检查
        self._check_consistency()

        # 7. 赛季完整性检查
        self._check_season_coverage()

        self.close()

        logger.info("=" * 60)
        logger.info(f"检查完成: 总计 {self.results['summary']['total_checks']} 项, "
                    f"通过 {self.results['summary']['passed']}, "
                    f"警告 {self.results['summary']['warnings']}, "
                    f"错误 {self.results['summary']['errors']}")
        logger.info("=" * 60)

        return self.results

    def _check_tables_exist(self):
        """检查核心表是否存在"""
        core_tables = [
            'play_by_play', 'play_by_play_api', 'games', 'game_metadata',
            'teams', 'team_mapping', 'players', 'player_per_game',
            'player_advanced', 'player_team_seasons', 'team_games',
            'team_stats_per_game', 'league_averages', 'seasons'
        ]

        for table in core_tables:
            if self.check_table_exists(table):
                self._add_check(
                    f'表存在性: {table}',
                    'pass',
                    f'表 {table} 存在'
                )
            else:
                self._add_check(
                    f'表存在性: {table}',
                    'warning',
                    f'表 {table} 不存在或不可访问'
                )

    def _check_row_counts(self):
        """检查数据行数"""
        cursor = self.conn.cursor()

        checks = [
            ('play_by_play', 1000, 'PBP主表数据量检查'),
            ('games', 10, '比赛表数据量检查'),
            ('teams', 1, '球队表数据量检查'),
        ]

        for table, min_rows, desc in checks:
            if not self.check_table_exists(table):
                self._add_check(desc, 'warning', f'表 {table} 不存在，跳过检查')
                continue

            cursor.execute(sql.SQL("SELECT COUNT(*) FROM {}").format(
                sql.Identifier(table)))
            count = cursor.fetchone()[0]

            if count >= min_rows:
                self._add_check(desc, 'pass', f'表 {table} 包含 {count:,} 条记录')
            else:
                self._add_check(
                    desc, 'error',
                    f'表 {table} 只有 {count:,} 条记录（期望 >= {min_rows:,}）'
                )

    def _check_null_values(self):
        """检查关键字段的空值情况"""
        cursor = self.conn.cursor()

        null_checks = [
            ('play_by_play', 'game_id', 0.05, 'PBP game_id 空值率'),
            ('play_by_play', 'event_type', 0.10, 'PBP event_type 空值率'),
            ('games', 'game_date', 0.10, '比赛日期空值率'),
        ]

        for table, column, threshold, desc in null_checks:
            if not self.check_table_exists(table):
                continue
            if not self.check_column_exists(table, column):
                self._add_check(desc, 'warning', f'列 {table}.{column} 不存在')
                continue

            cursor.execute(sql.SQL(
                "SELECT COUNT(*) FILTER (WHERE {} IS NULL) * 1.0 / NULLIF(COUNT(*), 0) "
                "FROM {}"
            ).format(
                sql.Identifier(column),
                sql.Identifier(table)
            ))
            null_rate = cursor.fetchone()[0] or 0

            if null_rate <= threshold:
                self._add_check(desc, 'pass', f'空值率 {null_rate:.2%}（阈值 {threshold:.2%}）')
            else:
                self._add_check(
                    desc, 'warning',
                    f'空值率 {null_rate:.2%} 超过阈值 {threshold:.2%}'
                )

    def _check_value_ranges(self):
        """检查数据范围是否合理"""
        cursor = self.conn.cursor()

        range_checks = []

        # 检查game_date范围
        if self.check_table_exists('games') and self.check_column_exists('games', 'game_date'):
            cursor.execute("""
                SELECT MIN(game_date), MAX(game_date)
                FROM games WHERE game_date IS NOT NULL
            """)
            row = cursor.fetchone()
            if row and row[0]:
                self._add_check(
                    '比赛日期范围',
                    'pass',
                    f'日期范围: {row[0]} ~ {row[1]}'
                )
                if row[0].year < 1946:
                    self._add_check(
                        '比赛日期范围（早期）',
                        'warning',
                        f'存在早于1946年的日期: {row[0]}'
                    )
            else:
                self._add_check('比赛日期范围', 'warning', 'games表中无有效日期')

        # 检查season范围
        if self.check_table_exists('games'):
            try:
                cursor.execute("""
                    SELECT MIN(season), MAX(season)
                    FROM games WHERE season IS NOT NULL
                """)
                row = cursor.fetchone()
                if row and row[0]:
                    self._add_check(
                        '赛季范围',
                        'pass',
                        f'赛季范围: {row[0]} ~ {row[1]}'
                    )
            except Exception as e:
                pass

    def _check_duplicates(self):
        """检查重复数据"""
        cursor = self.conn.cursor()

        dup_checks = [
            ('play_by_play', ['game_id', 'event_num', 'period'],
             'PBP重复事件检查'),
            ('games', ['game_id'],
             '比赛重复记录检查'),
        ]

        for table, columns, desc in dup_checks:
            if not self.check_table_exists(table):
                continue

            cols_exist = all(
                self.check_column_exists(table, col) for col in columns
            )
            if not cols_exist:
                continue

            col_str = ', '.join(columns)
            cursor.execute(sql.SQL("""
                SELECT COUNT(*) FROM (
                    SELECT {}, COUNT(*) as cnt
                    FROM {}
                    GROUP BY {}
                    HAVING COUNT(*) > 1
                ) dup
            """).format(
                sql.SQL(col_str),
                sql.Identifier(table),
                sql.SQL(col_str)
            ))
            dup_count = cursor.fetchone()[0]

            if dup_count == 0:
                self._add_check(desc, 'pass', '未发现重复数据')
            else:
                self._add_check(
                    desc, 'warning',
                    f'发现 {dup_count} 组重复数据'
                )

    def _check_consistency(self):
        """检查数据一致性"""
        cursor = self.conn.cursor()

        # 检查 game_metadata 与 play_by_play 的一致性
        if self.check_table_exists('game_metadata') and self.check_table_exists('play_by_play'):
            try:
                cursor.execute("""
                    SELECT COUNT(*)
                    FROM game_metadata gm
                    LEFT JOIN (
                        SELECT DISTINCT game_id FROM play_by_play
                    ) pbp ON gm.game_id = pbp.game_id
                    WHERE gm.pbp_imported = TRUE
                    AND pbp.game_id IS NULL
                """)
                inconsistent = cursor.fetchone()[0]
                if inconsistent == 0:
                    self._add_check(
                        'game_metadata与PBP一致性',
                        'pass',
                        '数据一致，无孤立记录'
                    )
                else:
                    self._add_check(
                        'game_metadata与PBP一致性',
                        'warning',
                        f'{inconsistent} 条metadata记录标记为已导入但PBP表中无对应数据'
                    )
            except Exception as e:
                self._add_check(
                    'game_metadata与PBP一致性',
                    'warning',
                    f'检查失败: {e}'
                )

    def _check_season_coverage(self):
        """检查赛季数据覆盖完整性"""
        cursor = self.conn.cursor()

        if self.check_table_exists('games') and self.check_column_exists('games', 'season'):
            try:
                cursor.execute("""
                    SELECT season, COUNT(*) as game_count
                    FROM games
                    WHERE season IS NOT NULL
                    GROUP BY season
                    ORDER BY season
                """)
                seasons = cursor.fetchall()

                if seasons:
                    self._add_check(
                        '赛季覆盖',
                        'pass',
                        f'共 {len(seasons)} 个赛季，总计 {sum(s[1] for s in seasons):,} 场比赛'
                    )

                    # 检查最小赛季
                    min_season = seasons[0][0]
                    if isinstance(min_season, int) and min_season < 1946:
                        self._add_check(
                            '赛季覆盖（早期）',
                            'warning',
                            f'最早赛季为 {min_season}，早于NBA成立年份(1946)'
                        )
                else:
                    self._add_check('赛季覆盖', 'warning', '未找到赛季数据')
            except Exception as e:
                self._add_check('赛季覆盖', 'warning', f'检查失败: {e}')

    def save_report(self, output_path: str = None) -> str:
        """保存质量报告到JSON文件"""
        if output_path is None:
            output_path = os.path.join(
                os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                'logs',
                f'quality_report_{datetime.now().strftime("%Y%m%d_%H%M%S")}.json'
            )

        os.makedirs(os.path.dirname(output_path), exist_ok=True)

        with open(output_path, 'w', encoding='utf-8') as f:
            json.dump(self.results, f, ensure_ascii=False, indent=2)

        logger.info(f"质量报告已保存到: {output_path}")
        return output_path

    def print_summary(self):
        """打印检查摘要"""
        s = self.results['summary']
        print("\n" + "=" * 60)
        print("数据质量检查报告")
        print("=" * 60)
        print(f"检查时间: {self.results['timestamp']}")
        print(f"总计检查: {s['total_checks']} 项")
        print(f"  ✓ 通过: {s['passed']}")
        print(f"  ⚠ 警告: {s['warnings']}")
        print(f"  ✗ 错误: {s['errors']}")
        print("=" * 60)

        if s['warnings'] > 0 or s['errors'] > 0:
            print("\n⚠ 需要关注的问题:")
            for check in self.results['checks']:
                if check['status'] in ('warning', 'error'):
                    icon = '⚠' if check['status'] == 'warning' else '✗'
                    print(f"  {icon} {check['name']}: {check['message']}")

        print()


def main():
    """命令行入口"""
    import argparse
    parser = argparse.ArgumentParser(description='NBA数据质量检查工具')
    parser.add_argument('--save', action='store_true',
                        help='保存报告到文件')
    parser.add_argument('--output', type=str, default=None,
                        help='报告输出路径')
    args = parser.parse_args()

    checker = DataQualityChecker()
    checker.run_all_checks()
    checker.print_summary()

    if args.save:
        report_path = checker.save_report(args.output)
        print(f"报告已保存: {report_path}")

    # 返回退出码
    if checker.results['summary']['errors'] > 0:
        return 1  # 有错误
    elif checker.results['summary']['warnings'] > 0:
        return 0  # 仅警告不影响退出
    return 0


if __name__ == '__main__':
    exit(main())
