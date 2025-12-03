// 预设的公交线路颜色表
// 使用时按顺序循环取色：index 超出后从第一个颜色重新开始

export const lineColors = [
  '#EA0B2A',
  '#94D40B',
  '#F8D000',
  '#60269E',
  '#60269E',
  '#D80169',
  '#FE6B01',
  '#00A0E8',
  '#6FC5E8',
  '#C3A5E1',
  '#792330',
  '#007A61',
  '#F095CE',
  '#827805',
  '#BDA686',
  '#2AD2C5',
]

// 根据序号获取颜色（会自动循环）
export const getLineColorByIndex = (index) => {
  if (!lineColors.length) return '#888888'
  const safeIndex = ((index % lineColors.length) + lineColors.length) % lineColors.length
  return lineColors[safeIndex]
}


