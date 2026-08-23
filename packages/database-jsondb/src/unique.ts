import { deepEqual } from 'koishi'
import type { Driver, Model } from 'koishi'
import { getValue } from './query'

type UniqueKeys = string[]

function normalizeKeys(keys: string | string[]): UniqueKeys {
  return (Array.isArray(keys) ? keys : [keys]).filter(Boolean)
}

function pushUniqueKeys(target: UniqueKeys[], keys: UniqueKeys) {
  if (!keys.length) return
  const key = keys.join('\0')
  if (!target.some(item => item.join('\0') === key)) {
    target.push(keys)
  }
}

// 汇总模型主键、unique 配置和索引文件中的唯一索引
export function collectUniqueKeys(model: Model, indexes: Driver.Index[]): UniqueKeys[] {
  const result: UniqueKeys[] = []
  pushUniqueKeys(result, normalizeKeys(model.primary))

  for (const keys of model.unique) {
    pushUniqueKeys(result, normalizeKeys(keys))
  }

  for (const index of model.indexes) {
    if (index.unique) {
      pushUniqueKeys(result, Object.keys(index.keys))
    }
  }

  for (const index of indexes) {
    if (index.unique) {
      pushUniqueKeys(result, Object.keys(index.keys))
    }
  }

  return result
}

// 返回首个与现有行冲突的唯一键集合；空值按 SQL 语义跳过
export function findDuplicate(tableData: any[], row: {}, uniqueKeysList: UniqueKeys[]): UniqueKeys | undefined {
  for (const keys of uniqueKeysList) {
    const values = keys.map(key => getValue(row, key))
    if (values.some(value => value === undefined || value === null)) continue

    const duplicated = tableData.some(existing => {
      return keys.every((key, index) => deepEqual(getValue(existing, key), values[index]))
    })

    if (duplicated) return keys
  }

  return undefined
}
