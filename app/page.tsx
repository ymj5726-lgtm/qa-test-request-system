'use client'

import { useEffect, useState } from 'react'

// Supabase 클라이언트 라이브러리를 위한 전역 변수
let supabase: any = null

// 🏢 제조처/납품처 프리셋 목록
const manufacturerList = [
  '(주)파마코스텍',
  'SDC',
  '솔루스첨단소재',
  'SKMJ',
  '동진쎄미켐'
]

// 🧪 채취량 프리셋 목록
const sampleQtyList = ['2g', '3g', '4g', '100mL']

// 창/탭을 닫으면 자동으로 세션이 지워지도록 sessionStorage 어댑터 구성
const sessionStorageAdapter = {
  getItem: (key: string) => {
    if (typeof window === 'undefined') return null
    return window.sessionStorage.getItem(key)
  },
  setItem: (key: string, value: string) => {
    if (typeof window === 'undefined') return
    window.sessionStorage.setItem(key, value)
  },
  removeItem: (key: string) => {
    if (typeof window === 'undefined') return
    window.sessionStorage.removeItem(key)
  },
}

export default function Home() {
  const [activeTab, setActiveTab] = useState('request')

  const [requester, setRequester] = useState('')
  const [lotNo, setLotNo] = useState('')
  const [sampleType, setSampleType] = useState('액체원료')
  const [requestList, setRequestList] = useState<any[]>([])

  const [judgement, setJudgement] = useState('')
  const [labelQty, setLabelQty] = useState('없음')
  const [manufacturerSupplier, setManufacturerSupplier] = useState('(주)파마코스텍')
  const [containerQty, setContainerQty] = useState('')
  const [totalQty, setTotalQty] = useState('')
  const [remarks, setRemarks] = useState('')
  const today = new Date().toISOString().split('T')[0]
  const [productName, setProductName] = useState('O0330')
  const [manufactureDate, setManufactureDate] = useState(today)
  const [requestDate, setRequestDate] = useState(today)
  const [department, setDepartment] = useState('음성공장 합성팀')
  const [judgementDate, setJudgementDate] = useState(today)
  const [isDbReady, setIsDbReady] = useState(false)
  const [dbError, setDbError] = useState<string | null>(null)

  // 🧪 [채취량 및 수기 작성 상태 추가]
  const [sampleQty, setSampleQty] = useState('2g')
  const [isCustomSampleQty, setIsCustomSampleQty] = useState(false)

  // 🔎 [검색 전용 상태] 접수대장과 결과통보의 독립된 검색 제어 (기본값 공란 및 전체구분)
  const [searchProduct, setSearchProduct] = useState('')
  const [searchType, setSearchType] = useState('')

  // 📄 [페이지네이션 전용 상태] 한 페이지에 15행씩 출력 제어
  // 1. 년도 검색 상태 추가
  const [searchYear, setSearchYear] = useState('')

  const [ledgerPage, setLedgerPage] = useState(1)
  const [resultPage, setResultPage] = useState(1)
  const itemsPerPage = 15

  const [editingId, setEditingId] = useState<any>(null)
  const [editFields, setEditFields] = useState<any>({})

  const [isCustomManufacturer, setIsCustomManufacturer] = useState(false)

  // 🔐 인증 및 회원가입 / 관리자 승인 상태
  const [session, setSession] = useState<any>(null)
  const [userProfile, setUserProfile] = useState<any>(null)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')
  const [signupName, setSignupName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isAuthLoading, setIsAuthLoading] = useState(true)
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false)
  const [pendingUsers, setPendingUsers] = useState<any[]>([])
  const [isUsersLoading, setIsUsersLoading] = useState(false)

  // 비밀번호 변경 관련 상태
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [newPassword, setNewPassword] = useState('')

  // ⚠️ 중요: 발급받으신 Supabase URL과 복사하신 Anon Key를 입력해 주세요!
  // DB 정보
  const SUPABASE_URL = 'https://ksuyhgnpiqnytafmabai.supabase.co'
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtzdXloZ25waXFueXRhZm1hYmFpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMTMyOTksImV4cCI6MjA5NDY4OTI5OX0.keZTkm7kWzq6ftrDo3xNZEImnWZnUT8CXYl2vDzkg_M'

  useEffect(() => {
    const loadSupabase = async () => {
      if (typeof window !== 'undefined') {
        if ((window as any).supabase) {
          initSupabase()
          return
        }
        const script = document.createElement('script')
        script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'
        script.async = true
        script.onload = () => initSupabase()
        script.onerror = () => {
          setDbError('데이터베이스 라이브러리를 불러오지 못했습니다.')
          setIsAuthLoading(false)
        }
        document.body.appendChild(script)
      }
    }
    loadSupabase()
  }, [])

  // 승인된 프로필인지 확인하는 함수
  const verifyApprovedProfile = async (
    userId: string,
    options?: { showAlertOnBlock?: boolean }
  ): Promise<any | null> => {
    if (!supabase || !userId) return null

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, full_name, role, status, created_at, approved_at')
        .eq('id', userId)
        .single()

      if (error || !data) {
        await supabase.auth.signOut()
        setUserProfile(null)
        if (options?.showAlertOnBlock) {
          alert('사용자 승인 정보를 확인할 수 없습니다. 관리자에게 문의해 주세요.')
        }
        return null
      }

      if (data.status !== 'approved') {
        await supabase.auth.signOut()
        setUserProfile(null)
        if (options?.showAlertOnBlock) {
          alert(
            data.status === 'rejected'
              ? '이용이 반려된 계정입니다. 관리자에게 문의해 주세요.'
              : '관리자 승인 대기 중인 계정입니다. 승인 후 이용해 주세요.'
          )
        }
        return null
      }

      setUserProfile(data)
      return data
    } catch {
      await supabase.auth.signOut()
      setUserProfile(null)
      return null
    }
  }

  // [Auth 확인용 useEffect]
  useEffect(() => {
    if (!isDbReady || !supabase) return

    let isMounted = true

    supabase.auth.getSession().then(async ({ data: { session } }: any) => {
      if (!isMounted) return
      if (session?.user?.id) {
        const approvedProfile = await verifyApprovedProfile(session.user.id)
        if (!isMounted) return
        if (approvedProfile) {
          setSession(session)
          await fetchData()
        } else {
          setSession(null)
        }
      } else {
        setSession(null)
        setUserProfile(null)
      }
      setIsAuthLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event: any, nextSession: any) => {
        if (!isMounted) return
        if (!nextSession?.user?.id) {
          setSession(null)
          setUserProfile(null)
          setRequestList([])
          setPendingUsers([])
          return
        }

        const approvedProfile = await verifyApprovedProfile(nextSession.user.id)
        if (!isMounted) return
        if (approvedProfile) {
          setSession(nextSession)
          await fetchData()
        } else {
          setSession(null)
        }
      }
    )

    return () => {
      isMounted = false
      subscription?.unsubscribe()
    }
  }, [isDbReady])

  const initSupabase = () => {
    try {
      const supabaseJS = (window as any).supabase
      if (supabaseJS) {
        supabase = supabaseJS.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
          auth: {
            storage: sessionStorageAdapter,
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        })
        setIsDbReady(true)
      } else {
        setIsDbReady(true)
        setIsAuthLoading(false)
        setDbError('Supabase 라이브러리 로드 오류')
      }
    } catch {
      setIsDbReady(true)
      setIsAuthLoading(false)
      setDbError('데이터베이스 초기화 에러')
    }
  }

  const fetchData = async (): Promise<any[]> => {
    if (!supabase) return []
    setDbError(null)
    try {
      const { data, error } = await supabase
        .from('requests')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      const rows = data || []
      setRequestList(rows)
      return rows
    } catch {
      setDbError('데이터 로드 실패')
      return []
    }
  }

  // 관리자 전용: 가입 신청 및 전체 사용자 프로필 조회
  const fetchPendingUsers = async () => {
    if (!supabase || userProfile?.role !== 'admin') return
    setIsUsersLoading(true)
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, full_name, role, status, created_at, approved_at')
        .order('created_at', { ascending: false })

      if (error) throw error
      setPendingUsers(data || [])
    } catch {
      alert('사용자 목록을 불러오지 못했습니다.')
    } finally {
      setIsUsersLoading(false)
    }
  }

  // 관리자 전용: 사용자 승인 / 반려 처리
  const handleUpdateUserStatus = async (targetUserId: string, nextStatus: 'approved' | 'rejected') => {
    if (!supabase || userProfile?.role !== 'admin') return
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          status: nextStatus,
          approved_at: nextStatus === 'approved' ? new Date().toISOString() : null,
        })
        .eq('id', targetUserId)

      if (error) throw error
      alert(nextStatus === 'approved' ? '사용자가 승인되었습니다.' : '사용자 신청이 반려되었습니다.')
      await fetchPendingUsers()
    } catch (error: any) {
      alert(`상태 변경 실패: ${error.message}`)
    }
  }

  const generateRequestNo = (currentSampleType: string, targetDate: string, currentList: any[]) => {
    if (!targetDate) return ''

    // 1. 날짜에서 하이픈(-) 등을 제거하고 숫자만 추출 후 YYMMDD 포맷팅 (예: "2026-05-19" -> "260519")
    const cleanDate = targetDate.replace(/[^0-9]/g, '')
    const datePart = cleanDate.substring(2, 8)

    // 2. 샘플 유형별 접두사 매핑 ('E' + 품목코드)
    const prefixMap: { [key: string]: string } = {
      액체원료: 'ER',
      고체원료: 'ER',
      제품: 'EP',
      중간체: 'EB',
      연구품: 'EPR',
      공정: 'EIP',
      기타: 'ET',
    }
    const prefix = prefixMap[currentSampleType] || 'ER'
    const fullPattern = prefix + datePart
    const list = Array.isArray(currentList) ? currentList : []
    const sameDayCount = list.filter((item) =>
      item && item.requestNo && item.requestNo.startsWith(fullPattern)
    ).length
    const serial = String(sameDayCount + 1).padStart(2, '0')
    return `${fullPattern}${serial}`
  }

  const saveData = async () => {
    if (!supabase) return alert('데이터베이스 준비 안됨')
    try {
      // 1. 데이터 가져오기 (ID 생성용)
      const { data: latestData, error: fetchError } = await supabase
        .from('requests')
        .select('*')
        .order('created_at', { ascending: false })
      if (fetchError) throw fetchError

      const currentList = latestData || []
      setRequestList(currentList)

      const autoRequestNo = generateRequestNo(sampleType, requestDate, currentList)
      const autoReportNo = `Q${autoRequestNo}`

      const newItem = {
        requester: requester || '',
        productName: productName || 'O0330',
        lotNo: lotNo || '',
        sampleType: sampleType || '액체원료',
        manufacturerSupplier: manufacturerSupplier || '',
        manufactureDate: manufactureDate || today,
        containerQty: containerQty || '',
        totalQty: totalQty || '',
        requestDate: requestDate || today,
        department: department || '음성공장 합성팀',
        remarks: remarks || '',
        judgementDate: judgementDate || today,
        judgement: judgement || '',
        labelQty: labelQty || '없음',
        requestNo: autoRequestNo,
        reportNo: autoReportNo,
        sampleQty: sampleQty || '',
        // 선검증 샘플 전달 정보 기본값
        preValidationDeliveryStatus: '미전달',
      }

      // 2. 데이터 저장
      const { error: insertError } = await supabase.from('requests').insert([newItem])
      if (insertError) throw insertError

      // 3. 리스트 새로고침 후, 정렬된 목록에서 저장한 의뢰가 있는 페이지 계산
      const refreshedList = await fetchData()

      // 새 의뢰를 바로 확인할 수 있도록 기존 검색 조건 초기화
      setSearchProduct('')
      setSearchType('')
      setSearchYear('')

      const sortedList = sortLedgerRequests(refreshedList)
      const savedIndex = sortedList.findIndex((item: any) => item.requestNo === autoRequestNo)
      setLedgerPage(savedIndex >= 0 ? Math.floor(savedIndex / itemsPerPage) + 1 : 1)

      // 페이지 상태와 탭 상태 업데이트
      setEditingId(null)
      setActiveTab('ledger')

      alert(`저장 완료\n의뢰번호: ${autoRequestNo}\n성적번호: ${autoReportNo}`)

      // 폼 리셋
      setRequester('')
      setProductName('O0330')
      setLotNo('')
      setSampleType('액체원료')
      setManufacturerSupplier('(주)파마코스텍')
      setIsCustomManufacturer(false)
      setContainerQty('')
      setTotalQty('')
      setRemarks('')
      setSampleQty('2g')
      setIsCustomSampleQty(false)
    } catch (error: any) {
      alert(`저장 실패: ${error.message}`)
    }
  }

  const deleteItem = async (id: any) => {
    if (!supabase) return
    const confirmDelete = window.confirm('선택한 의뢰를 삭제하시겠습니까?')
    if (!confirmDelete) return
    try {
      const { error } = await supabase.from('requests').delete().eq('id', id)
      if (error) throw error
      const updatedList = requestList.filter((item) => item.id !== id)
      setRequestList(updatedList)
    } catch {
      alert('삭제 실패')
    }
  }

  const startEditing = (item: any) => {
    setEditingId(item.id)
    setEditFields({ ...item })
  }

  const handleEditChange = (field: string, value: string) => {
    setEditFields((prev: any) => ({ ...prev, [field]: value }))
  }

  const saveEditing = async (id: any) => {
    if (!supabase) return
    try {
      const { error } = await supabase
        .from('requests')
        .update({
          requester: editFields.requester,
          productName: editFields.productName,
          lotNo: editFields.lotNo,
          sampleType: editFields.sampleType,
          manufacturerSupplier: editFields.manufacturerSupplier,
          manufactureDate: editFields.manufactureDate,
          containerQty: editFields.containerQty,
          totalQty: editFields.totalQty,
          requestDate: editFields.requestDate,
          department: editFields.department,
          remarks: editFields.remarks,
          sampleQty: editFields.sampleQty,
        })
        .eq('id', id)
      if (error) throw error
      await fetchData()
      setEditingId(null)
      alert('수정 완료')
    } catch {
      alert('수정 실패')
    }
  }

  const getFilteredRequests = (sourceList: any[] = requestList) => {
    return sourceList.filter((item) => {
      const productMatch =
        !searchProduct || item.productName?.toLowerCase().includes(searchProduct.toLowerCase())
      const typeMatch = !searchType || item.sampleType === searchType
      const yearMatch = !searchYear || (item.requestDate && item.requestDate.startsWith(searchYear))
      return productMatch && typeMatch && yearMatch
    })
  }

  // 접수대장 정렬: 의뢰일 최신순, 같은 날짜는 의뢰번호 오름차순
  const sortLedgerRequests = (items: any[]) => {
    return [...items].sort((a, b) => {
      const dateA = String(a.requestDate ?? '')
      const dateB = String(b.requestDate ?? '')
      const dateCompare = dateB.localeCompare(dateA) // 최신 날짜가 먼저
      if (dateCompare !== 0) return dateCompare

      return String(a.requestNo ?? '').localeCompare(
        String(b.requestNo ?? ''),
        'en',
        { numeric: true, sensitivity: 'base' }
      )
    })
  }

  // 접수대장 표시 및 엑셀 다운로드에 동일한 정렬 적용
  const getSortedLedgerRequests = (sourceList: any[] = requestList) => {
    return sortLedgerRequests(getFilteredRequests(sourceList))
  }

  // 시험결과통보도 접수대장과 같은 기준(의뢰일 최신순, 같은 날짜는 의뢰번호 오름차순) 적용
  const getSortedResultRequests = (sourceList: any[] = requestList) => {
    return sortLedgerRequests(getFilteredRequests(sourceList))
  }

  // 데이터에서 등록된 년도만 뽑아서 중복 제거 및 최신순 정렬
  const availableYears = Array.from(
    new Set(requestList.map((item) => item.requestDate?.substring(0, 4)).filter(Boolean))
  )
    .sort()
    .reverse()

  // 수정 모드 진입
  const startEdit = (row: any) => {
    setEditingId(row.id)
    setEditFields({ ...row, _editingRowId: row.id })
  }

  // 결과통보에서 행별 편집값을 분리해 다른 행의 입력값이 섞이지 않도록 처리
  const handleResultFieldChange = (row: any, field: string, value: any) => {
    setEditFields((prev: any) => ({
      ...(prev._editingRowId === row.id ? prev : row),
      _editingRowId: row.id,
      [field]: value,
    }))
  }

  // 데이터 저장 및 읽기 모드 전환
  const saveItem = async (id: number, row: any) => {
    try {
      const fields = editFields._editingRowId === id ? { ...row, ...editFields } : row

      // 데이터베이스 컬럼명에 맞게 키를 수정했습니다.
      const { error } = await supabase
        .from('requests')
        .update({
          manager: fields.manager ?? '',
          judgement: fields.judgement ?? '',
          judgementDate: fields.judgementDate || null,
          labelQty: fields.labelQty ?? '없음',
          preValidationDeliveryStatus: fields.preValidationDeliveryStatus ?? '미전달',
          // date 타입 컬럼에는 빈 문자열 대신 null 저장
          preValidationDeliveryDate: fields.preValidationDeliveryDate || null,
        })
        .eq('id', id)

      if (error) throw error
      await fetchData()
      alert('저장되었습니다.')
      setEditingId(null)
      setEditFields({})
    } catch (error) {
      console.error('저장 실패 원인:', error)
      alert('저장 실패')
    }
  }

  // [시험결과통보 탭 전용] 삭제 함수 (기존 deleteItem 건드리지 않음)
  const deleteResultItem = async (id: number) => {
    if (!window.confirm('선택한 의뢰를 삭제하시겠습니까?')) return
    try {
      const { error } = await supabase.from('requests').delete().eq('id', id)
      if (error) throw error
      fetchData()
    } catch {
      alert('삭제 실패')
    }
  }

  const downloadExcel = () => {
    const filteredData = getSortedLedgerRequests()
    const headers = [
      'No',
      '시험항목',
      '의뢰자',
      '의뢰일',
      '의뢰번호',
      '성적번호',
      '품명',
      '제조번호',
      '제조자/납품자',
      '채취량',
      '제조/입고 일자',
      '용기수량',
      '입고수량',
      '의뢰부서',
      '비고',
    ]
    const formatCell = (cell: any) => {
      let value = String(cell || '')
      const quote = String.fromCharCode(34)
      if (value.includes(quote)) value = value.replace(new RegExp(quote, 'g'), quote + quote)
      if (value.includes(',') || value.includes(quote) || value.includes('\n')) {
        return quote + value + quote
      }
      return value
    }
    const csvRows = filteredData
      .map((item, index) =>
        [
          index + 1,
          formatCell(item.sampleType),
          formatCell(item.requester),
          formatCell(item.requestDate),
          formatCell(item.requestNo),
          formatCell(item.reportNo),
          formatCell(item.productName),
          formatCell(item.lotNo),
          formatCell(item.manufacturerSupplier),
          formatCell(item.sampleQty),
          formatCell(item.manufactureDate),
          formatCell(item.containerQty),
          formatCell(item.totalQty),
          formatCell(item.department),
          formatCell(item.remarks),
        ].join(',')
      )
      .join('\n')

    const csvContent = '\uFEFF' + headers.join(',') + '\n' + csvRows
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', '접수대장.csv')
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const downloadResultExcel = () => {
    // 현재 시험결과통보 화면의 검색 조건이 적용된 데이터
    const filteredData = getSortedResultRequests()

    const headers = [
      'No.',
      '시험항목',
      '성적번호',
      '품목명',
      '제조번호',
      '담당자',
      '판정결과',
      '판정일자',
      '라벨 발행매수',
      '선검증 샘플 전달여부',
      '선검증 샘플 전달일자',
    ]

    const formatCell = (cell: unknown) => {
      let value = String(cell ?? '')
      const quote = String.fromCharCode(34)

      if (value.includes(quote)) {
        value = value.replace(new RegExp(quote, 'g'), quote + quote)
      }

      if (value.includes(',') || value.includes(quote) || value.includes('\n')) {
        return quote + value + quote
      }

      return value
    }

    const csvRows = filteredData
      .map((item, index) =>
        [
          index + 1,
          formatCell(item.sampleType),
          formatCell(item.reportNo),
          formatCell(item.productName),
          formatCell(item.lotNo),
          formatCell(item.manager),
          formatCell(item.judgement),
          formatCell(item.judgementDate),
          formatCell(item.labelQty),
          formatCell(
            item.sampleType === '제품'
              ? item.preValidationDeliveryStatus ?? '미전달'
              : '해당없음'
          ),
          formatCell(
            item.sampleType === '제품' ? item.preValidationDeliveryDate ?? '' : '해당없음'
          ),
        ].join(',')
      )
      .join('\n')

    const csvContent = '\uFEFF' + headers.join(',') + '\n' + csvRows

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', '시험결과통보.csv')

    document.body.appendChild(link)
    link.click()

    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  // 1. 로그인 함수 (관리자 승인 상태 검증 포함)
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supabase) return alert('데이터베이스 준비 안됨')

    setIsAuthSubmitting(true)
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error || !data?.user?.id) {
        alert('로그인 실패: 이메일이나 비밀번호를 확인해주세요.')
        return
      }

      const approvedProfile = await verifyApprovedProfile(data.user.id, { showAlertOnBlock: true })
      if (approvedProfile) {
        setSession(data.session)
        setPassword('')
        await fetchData()
      }
    } finally {
      setIsAuthSubmitting(false)
    }
  }

  // 1-2. 회원가입 함수 (가입 후 관리자 승인 대기 상태로 전환)
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supabase) return alert('데이터베이스 준비 안됨')

    setIsAuthSubmitting(true)
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: signupName.trim(),
          },
        },
      })

      if (error) {
        alert(`회원가입 실패: ${error.message}`)
        return
      }

      // 가입 직후 세션이 생성되어도 승인 전까지는 로그아웃 상태로 유지
      await supabase.auth.signOut()
      setSession(null)
      setUserProfile(null)
      setSignupName('')
      setPassword('')
      setAuthMode('login')
      alert('회원가입이 완료되었습니다. 관리자 승인 후 로그인하여 이용해 주세요.')
    } finally {
      setIsAuthSubmitting(false)
    }
  }

  // 2. 로그아웃 함수
  const handleLogout = async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setSession(null)
    setUserProfile(null)
    setActiveTab('request')
  }

  // 3. 비밀번호 변경 함수
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    const { error } = await supabase.auth.updateUser({ password: newPassword })

    if (error) {
      alert(`비밀번호 변경 실패: ${error.message}`)
    } else {
      alert('비밀번호가 성공적으로 변경되었습니다. 안전을 위해 다시 로그인해주세요.')
      setIsChangingPassword(false)
      setNewPassword('')
      await supabase.auth.signOut() // 비밀번호 변경 후 강제 로그아웃
    }
  }

  // --- 로그인/승인 상태 확인 화면 ---
  if (isAuthLoading) {
    return (
      <div className="flex h-screen items-center justify-center font-bold text-xl">
        시스템을 불러오는 중입니다...
      </div>
    )
  }

  // 로그인이 안 되어 있거나 승인된 프로필이 없을 때 보여줄 로그인 / 회원가입 화면
  if (!session || !userProfile) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-100 px-4">
        <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
          <h2 className="text-2xl font-bold mb-2 text-center">시험의뢰 시스템</h2>
          <p className="text-xs text-gray-500 text-center mb-6">
            {authMode === 'login'
              ? '승인된 계정으로 로그인해 주세요.'
              : '회원가입 신청 후 관리자 승인 완료 시 이용할 수 있습니다.'}
          </p>

          <div className="grid grid-cols-2 gap-2 mb-6 bg-gray-100 p-1 rounded">
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`py-2 rounded text-sm font-bold transition ${
                authMode === 'login' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-600'
              }`}
            >
              로그인
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('signup')}
              className={`py-2 rounded text-sm font-bold transition ${
                authMode === 'signup' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-600'
              }`}
            >
              회원가입
            </button>
          </div>

          {authMode === 'login' ? (
            <form onSubmit={handleLogin}>
              <div className="mb-4">
                <label className="block text-gray-700 mb-2 text-sm font-bold">이메일</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="border p-2 w-full rounded"
                  required
                />
              </div>
              <div className="mb-6">
                <label className="block text-gray-700 mb-2 text-sm font-bold">비밀번호</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="border p-2 w-full rounded"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isAuthSubmitting}
                className="w-full bg-blue-600 text-white p-2.5 rounded hover:bg-blue-700 font-bold disabled:opacity-50"
              >
                {isAuthSubmitting ? '확인 중...' : '로그인'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignUp}>
              <div className="mb-4">
                <label className="block text-gray-700 mb-2 text-sm font-bold">이름</label>
                <input
                  type="text"
                  value={signupName}
                  onChange={(e) => setSignupName(e.target.value)}
                  placeholder="예: 홍길동"
                  className="border p-2 w-full rounded"
                  required
                />
              </div>
              <div className="mb-4">
                <label className="block text-gray-700 mb-2 text-sm font-bold">이메일</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="border p-2 w-full rounded"
                  required
                />
              </div>
              <div className="mb-6">
                <label className="block text-gray-700 mb-2 text-sm font-bold">비밀번호</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="6자 이상 입력"
                  minLength={6}
                  className="border p-2 w-full rounded"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isAuthSubmitting}
                className="w-full bg-green-600 text-white p-2.5 rounded hover:bg-green-700 font-bold disabled:opacity-50"
              >
                {isAuthSubmitting ? '가입 신청 중...' : '회원가입 신청 (승인 대기)'}
              </button>
            </form>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 max-w-[98%] mx-auto relative min-h-screen">
      {/* 로그인 정보 & 비밀번호 변경 UI */}
      <div className="flex justify-end items-center gap-3 mb-4 bg-white p-3 rounded border shadow-sm relative z-20">
        <span className="text-sm font-semibold text-gray-700">
          {userProfile?.full_name ? `${userProfile.full_name} (${session.user.email})` : session.user.email} 님
          {userProfile?.role === 'admin' && (
            <span className="ml-2 px-2 py-0.5 text-xs bg-purple-100 text-purple-800 rounded font-bold">
              관리자
            </span>
          )}
        </span>
        <button
          onClick={() => setIsChangingPassword(!isChangingPassword)}
          className="border border-gray-400 px-3 py-1 rounded text-sm hover:bg-gray-200"
        >
          비밀번호 변경
        </button>
        <button
          onClick={handleLogout}
          className="bg-red-500 text-white px-3 py-1 rounded text-sm hover:bg-red-600"
        >
          로그아웃
        </button>
      </div>

      {isChangingPassword && (
        <div className="mb-6 p-4 border border-blue-300 bg-blue-50 rounded relative z-20">
          <form onSubmit={handleChangePassword} className="flex gap-2 items-center">
            <label className="text-sm font-bold">새 비밀번호:</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="border p-1 rounded"
              placeholder="새 비밀번호 입력 (6자 이상)"
              required
              minLength={6}
            />
            <button
              type="submit"
              className="bg-blue-600 text-white px-3 py-1 rounded text-sm hover:bg-blue-700"
            >
              변경 저장
            </button>
            <button
              type="button"
              onClick={() => setIsChangingPassword(false)}
              className="border border-gray-400 bg-white px-3 py-1 rounded text-sm"
            >
              취소
            </button>
          </form>
        </div>
      )}

      {/* 워터마크 영역 */}
      <div className="absolute inset-0 z-[-1] flex items-center justify-center pointer-events-none opacity-[0.05]">
        <img src="/logo.png" alt="회사 워터마크" className="w-[600px] h-auto grayscale" />
      </div>

      <div className="flex items-center gap-4 mb-6">
        <img
          src="/logo.png"
          alt="PHARMACOS Logo"
          className="h-12 w-auto object-contain"
          onError={(e) => (e.currentTarget.style.display = 'none')}
        />
        <h1 className="text-3xl font-bold mb-8 relative z-10">시험 의뢰 관리 시스템 (Supabase)</h1>
      </div>

      {!isDbReady && !dbError && (
        <div className="bg-yellow-50 text-yellow-800 p-3 rounded mb-6 text-sm border border-yellow-200">
          데이터베이스 연결 준비 중...
        </div>
      )}
      {dbError && (
        <div className="bg-red-50 text-red-800 p-4 rounded mb-6 text-sm border border-red-200 space-y-2">
          <p className="font-bold">⚠️ 데이터베이스 오류</p>
          <pre>{dbError}</pre>
        </div>
      )}

      <div className="flex gap-3 mb-8 relative z-10 flex-wrap">
        <button
          onClick={() => setActiveTab('request')}
          className={`border px-4 py-2 ${
            activeTab === 'request' ? 'bg-gray-200 font-bold' : 'bg-white'
          }`}
        >
          시험의뢰
        </button>
        <button
          onClick={() => {
            setActiveTab('ledger')
            setLedgerPage(1)
            setEditingId(null)
          }}
          className={`border px-4 py-2 ${
            activeTab === 'ledger' ? 'bg-gray-200 font-bold' : 'bg-white'
          }`}
        >
          접수대장
        </button>
        <button
          onClick={() => {
            setActiveTab('result')
            setResultPage(1)
          }}
          className={`border px-4 py-2 ${
            activeTab === 'result' ? 'bg-gray-200 font-bold' : 'bg-white'
          }`}
        >
          시험결과통보
        </button>
        {userProfile?.role === 'admin' && (
          <button
            onClick={() => {
              setActiveTab('users')
              fetchPendingUsers()
            }}
            className={`border px-4 py-2 ${
              activeTab === 'users' ? 'bg-purple-100 border-purple-400 font-bold text-purple-900' : 'bg-white'
            }`}
          >
            사용자 승인
          </button>
        )}
      </div>

      {/* 의뢰 탭 */}
      {activeTab === 'request' && (
        <div className="space-y-6 relative z-10">
          <table className="w-full border-collapse border-2 border-black text-sm text-left">
            <tbody>
              {/* 1행: 품명 / 시험항목 종류 */}
              <tr>
                <th className="border border-black bg-gray-50 p-3 w-1/6 font-semibold text-center whitespace-normal">
                  품명
                </th>
                <td className="border border-black p-2 w-2/6 bg-white/80">
                  <select
                    className="border p-2 w-full rounded bg-white"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                  >
                    <option value="O0330">O0330</option>
                    <option value="O0711">O0711</option>
                    <option value="O0731">O0731</option>
                    <option value="O0830">O0830</option>
                    <option value="G0720">G0720</option>
                    <option value="LX0556">LX0556</option>
                    <option value="LX0566">LX0566</option>
                    <option value="DCPM-383">DCPM-383</option>
                    <option value="HTM-K940">HTM-K940</option>
                    <option value="LHT-6634">LHT-6634</option>
                    <option value="GP-A079">GP-A079</option>
                    <option value="ACT">ACT</option>
                    <option value="EA">EA</option>
                    <option value="EtOH(99.5%)">EtOH(99.5%)</option>
                    <option value="MC">MC</option>
                    <option value="MCB">MCB</option>
                    <option value="THF">THF</option>
                    <option value="MeOH">MeOH</option>
                    <option value="TOL">TOL</option>
                    <option value="Xylene">Xylene</option>
                    <option value="HEP">HEP</option>
                    <option value="EDC">EDC</option>
                  </select>
                </td>
                <th className="border border-black bg-gray-50 p-3 w-1/6 font-semibold text-center whitespace-normal">
                  시험항목
                  <br />
                  종류
                </th>
                <td className="border border-black p-2 w-2/6 bg-white/80">
                  <select
                    className="border p-2 w-full rounded bg-white"
                    value={sampleType}
                    onChange={(e) => setSampleType(e.target.value)}
                  >
                    <option value="액체원료">액체원료</option>
                    <option value="고체원료">고체원료</option>
                    <option value="중간체">중간체</option>
                    <option value="제품">제품</option>
                    <option value="연구품">연구품</option>
                    <option value="공정">공정</option>
                    <option value="기타">기타</option>
                  </select>
                </td>
              </tr>

              {/* 2행: 제조번호 / 제조자 및 납품자 */}
              <tr>
                <th className="border border-black bg-gray-50 p-3 font-semibold text-center whitespace-normal">
                  제조번호
                  <br />
                  (Lot No.)
                </th>
                <td className="border border-black p-2 bg-white/80">
                  <input
                    className="border p-2 w-full rounded"
                    placeholder="제조번호 입력"
                    value={lotNo}
                    onChange={(e) => setLotNo(e.target.value)}
                  />
                </td>
                <th className="border border-black bg-gray-50 p-3 font-semibold text-center whitespace-normal">
                  제조자 /<br />
                  납품자
                </th>
                <td className="border border-black p-2 bg-white/80">
                  {!isCustomManufacturer ? (
                    <select
                      className="border p-2 w-full rounded bg-white"
                      value={manufacturerSupplier}
                      onChange={(e) => {
                        if (e.target.value === 'custom_write') {
                          setIsCustomManufacturer(true)
                          setManufacturerSupplier('')
                        } else {
                          setManufacturerSupplier(e.target.value)
                        }
                      }}
                    >
                      <option value="">-- 선택 --</option>
                      {manufacturerList.map((mfg) => (
                        <option key={mfg} value={mfg}>
                          {mfg}
                        </option>
                      ))}
                      <option value="custom_write">🖋️ 직접 입력</option>
                    </select>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        className="border p-2 w-full rounded"
                        placeholder="직접 입력"
                        value={manufacturerSupplier}
                        onChange={(e) => setManufacturerSupplier(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setIsCustomManufacturer(false)
                          setManufacturerSupplier('(주)파마코스텍')
                        }}
                        className="border px-3 py-1 bg-gray-100 rounded text-xs whitespace-nowrap"
                      >
                        목록
                      </button>
                    </div>
                  )}
                </td>
              </tr>

              {/* 3행: 용기 수량 / 제조일자 */}
              <tr>
                <th className="border border-black bg-gray-50 p-3 font-semibold text-center whitespace-normal">
                  용기 수량
                </th>
                <td className="border border-black p-2 bg-white/80">
                  <input
                    className="border p-2 w-full rounded"
                    placeholder="예: 10 Box, 5 D/M"
                    value={containerQty}
                    onChange={(e) => setContainerQty(e.target.value)}
                  />
                </td>
                <th className="border border-black bg-gray-50 p-3 font-semibold text-center whitespace-normal">
                  제조 / 입고
                  <br />
                  일자
                </th>
                <td className="border border-black p-2 bg-white/80">
                  <input
                    type="date"
                    className="border p-2 w-full rounded"
                    value={manufactureDate}
                    onChange={(e) => setManufactureDate(e.target.value)}
                  />
                </td>
              </tr>

              {/* 4행: 입고 수량 / 의뢰일 */}
              <tr>
                <th className="border border-black bg-gray-50 p-3 font-semibold text-center whitespace-normal">
                  제조 / 입고
                  <br />
                  수량
                </th>
                <td className="border border-black p-2 bg-white/80">
                  <input
                    className="border p-2 w-full rounded"
                    placeholder="예: 20,000g, 40.0kg"
                    value={totalQty}
                    onChange={(e) => setTotalQty(e.target.value)}
                  />
                </td>
                <th className="border border-black bg-gray-50 p-3 font-semibold text-center">
                  의뢰일
                </th>
                <td className="border border-black p-2 bg-white/80">
                  <input
                    type="date"
                    className="border p-2 w-full rounded"
                    value={requestDate}
                    onChange={(e) => setRequestDate(e.target.value)}
                  />
                </td>
              </tr>

              {/* 5행: 채취량 / 의뢰부서 */}
              <tr>
                <th className="border border-black bg-gray-50 p-3 font-semibold text-center whitespace-normal">
                  채취량
                </th>
                <td className="border border-black p-2 bg-white/80">
                  {!isCustomSampleQty ? (
                    <select
                      className="border p-2 w-full rounded bg-white"
                      value={sampleQty}
                      onChange={(e) => {
                        if (e.target.value === 'custom_qty_write') {
                          setIsCustomSampleQty(true)
                          setSampleQty('')
                        } else {
                          setSampleQty(e.target.value)
                        }
                      }}
                    >
                      {sampleQtyList.map((qty) => (
                        <option key={qty} value={qty}>
                          {qty}
                        </option>
                      ))}
                      <option value="custom_qty_write">🖋️ 직접 입력</option>
                    </select>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        className="border p-2 w-full rounded"
                        placeholder="예: 5g, 10g"
                        value={sampleQty}
                        onChange={(e) => setSampleQty(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setIsCustomSampleQty(false)
                          setSampleQty('2g')
                        }}
                        className="border px-3 py-1 bg-gray-100 rounded text-xs whitespace-nowrap"
                      >
                        목록
                      </button>
                    </div>
                  )}
                </td>
                <th className="border border-black bg-gray-50 p-3 font-semibold text-center whitespace-normal">
                  의뢰부서
                </th>
                <td className="border border-black p-2 bg-white/80">
                  <select
                    className="border p-2 w-full rounded bg-white"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                  >
                    <option value="음성공장 합성팀">음성공장 합성팀</option>
                    <option value="음성공장 품질팀">음성공장 품질팀</option>
                    <option value="화성공장">화성공장</option>
                  </select>
                </td>
              </tr>

              {/* 6행: 의뢰자(채취자) / 빈칸 */}
              <tr>
                <th className="border border-black bg-gray-50 p-3 font-semibold text-center whitespace-normal">
                  의뢰자
                </th>
                <td className="border border-black p-2 bg-white/80">
                  <input
                    className="border p-2 w-full rounded"
                    placeholder="이름 입력"
                    value={requester}
                    onChange={(e) => setRequester(e.target.value)}
                  />
                </td>
                <th className="border border-black bg-gray-50 p-3 font-semibold text-center"></th>
                <td className="border border-black p-2 bg-gray-100"></td>
              </tr>

              {/* 7행: 비고 */}
              <tr>
                <th className="border border-black bg-gray-50 p-3 font-semibold text-center whitespace-normal">
                  비고
                  <br />
                  (참고사항)
                </th>
                <td colSpan={3} className="border border-black p-2 bg-white/80">
                  <input
                    className="border p-2 w-full rounded"
                    placeholder="비고 입력"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                  />
                </td>
              </tr>
            </tbody>
          </table>

          <button
            onClick={saveData}
            className="bg-black text-white px-4 py-3 hover:bg-gray-800 w-full mt-4 rounded font-bold text-lg shadow-md"
          >
            의뢰서 저장
          </button>
        </div>
      )}

      {/* 접수대장 탭 */}
      {activeTab === 'ledger' && (
        <div className="overflow-x-auto relative z-10 bg-white/80 p-4 rounded border">
          <div className="mb-4 flex gap-3 items-center flex-wrap">
            <select
              className="border p-2 rounded bg-white"
              value={searchYear}
              onChange={(e) => {
                setSearchYear(e.target.value)
                setLedgerPage(1)
              }}
            >
              <option value="">전체 년도</option>
              {availableYears.map((year) => (
                <option key={year} value={year}>
                  {year}년
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="품목명 검색"
              className="border p-2 rounded"
              value={searchProduct}
              onChange={(e) => {
                setSearchProduct(e.target.value)
                setLedgerPage(1)
              }}
            />
            <select
              className="border p-2 rounded bg-white"
              value={searchType}
              onChange={(e) => {
                setSearchType(e.target.value)
                setLedgerPage(1)
              }}
            >
              <option value="">전체 구분</option>
              <option value="액체원료">액체원료</option>
              <option value="고체원료">고체원료</option>
              <option value="제품">제품</option>
              <option value="중간체">중간체</option>
              <option value="연구품">연구품</option>
              <option value="공정">공정</option>
              <option value="기타">기타</option>
            </select>
            <button
              onClick={downloadExcel}
              className="bg-green-600 text-white px-4 py-2 rounded font-bold hover:bg-green-700 ml-2"
            >
              Excel 다운로드
            </button>
          </div>

          <table className="w-full border text-xs text-center whitespace-nowrap bg-white">
            <thead className="bg-gray-100">
              <tr>
                <th className="border p-2">No.</th>
                <th className="border p-2">시험항목</th>
                <th className="border p-2">의뢰자</th>
                <th className="border p-2">의뢰일</th>
                <th className="border p-2">의뢰번호</th>
                <th className="border p-2">성적번호</th>
                <th className="border p-2">품명</th>
                <th className="border p-2">제조번호</th>
                <th className="border p-2">제조자/납품자</th>
                <th className="border p-2">채취량</th>
                <th className="border p-2">제조/입고 일자</th>
                <th className="border p-2">용기수량</th>
                <th className="border p-2">입고수량</th>
                <th className="border p-2">의뢰부서</th>
                <th className="border p-2">비고</th>
                <th className="border p-2">관리</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const filtered = getSortedLedgerRequests()
                const startIndex = (ledgerPage - 1) * itemsPerPage
                const paginated = filtered.slice(startIndex, startIndex + itemsPerPage)
                return paginated.length > 0 ? (
                  paginated.map((item, index) => {
                    const isEditing = editingId === item.id
                    return (
                      <tr key={item.id || index} className="hover:bg-gray-50">
                        <td className="border p-2">{startIndex + index + 1}</td>
                        <td className="border p-2">
                          {isEditing ? (
                            <select
                              className="border p-1 rounded bg-white text-xs"
                              value={editFields.sampleType || ''}
                              onChange={(e) => handleEditChange('sampleType', e.target.value)}
                            >
                              <option value="액체원료">액체원료</option>
                              <option value="고체원료">고체원료</option>
                              <option value="중간체">중간체</option>
                              <option value="제품">제품</option>
                              <option value="연구품">연구품</option>
                              <option value="공정">공정</option>
                              <option value="기타">기타</option>
                            </select>
                          ) : (
                            item.sampleType
                          )}
                        </td>
                        <td className="border p-2">
                          {isEditing ? (
                            <input
                              type="text"
                              className="border p-1 rounded text-xs w-20"
                              value={editFields.requester || ''}
                              onChange={(e) => handleEditChange('requester', e.target.value)}
                            />
                          ) : (
                            item.requester || '-'
                          )}
                        </td>
                        <td className="border p-2">
                          {isEditing ? (
                            <input
                              type="date"
                              className="border p-1 rounded text-xs"
                              value={editFields.requestDate || ''}
                              onChange={(e) => handleEditChange('requestDate', e.target.value)}
                            />
                          ) : (
                            item.requestDate
                          )}
                        </td>
                        <td className="border p-2 font-mono text-xs">{item.requestNo}</td>
                        <td className="border p-2 font-mono text-xs">{item.reportNo}</td>
                        <td className="border p-2">
                          {isEditing ? (
                            <input
                              type="text"
                              className="border p-1 rounded text-xs w-24"
                              value={editFields.productName || ''}
                              onChange={(e) => handleEditChange('productName', e.target.value)}
                            />
                          ) : (
                            item.productName
                          )}
                        </td>
                        <td className="border p-2">
                          {isEditing ? (
                            <input
                              type="text"
                              className="border p-1 rounded text-xs w-28"
                              value={editFields.lotNo || ''}
                              onChange={(e) => handleEditChange('lotNo', e.target.value)}
                            />
                          ) : (
                            item.lotNo
                          )}
                        </td>
                        <td className="border p-2">
                          {isEditing ? (
                            <input
                              type="text"
                              className="border p-1 rounded text-xs w-24"
                              value={editFields.manufacturerSupplier || ''}
                              onChange={(e) =>
                                handleEditChange('manufacturerSupplier', e.target.value)
                              }
                            />
                          ) : (
                            item.manufacturerSupplier
                          )}
                        </td>
                        <td className="border p-2 text-xs font-semibold">
                          {isEditing ? (
                            <input
                              type="text"
                              className="border p-1 rounded text-xs w-16"
                              value={editFields.sampleQty || ''}
                              onChange={(e) => handleEditChange('sampleQty', e.target.value)}
                            />
                          ) : (
                            item.sampleQty || '-'
                          )}
                        </td>
                        <td className="border p-2">
                          {isEditing ? (
                            <input
                              type="date"
                              className="border p-1 rounded text-xs"
                              value={editFields.manufactureDate || ''}
                              onChange={(e) =>
                                handleEditChange('manufactureDate', e.target.value)
                              }
                            />
                          ) : (
                            item.manufactureDate
                          )}
                        </td>
                        <td className="border p-2">
                          {isEditing ? (
                            <input
                              type="text"
                              className="border p-1 rounded text-xs w-20"
                              value={editFields.containerQty || ''}
                              onChange={(e) => handleEditChange('containerQty', e.target.value)}
                            />
                          ) : (
                            item.containerQty
                          )}
                        </td>
                        <td className="border p-2">
                          {isEditing ? (
                            <input
                              type="text"
                              className="border p-1 rounded text-xs w-20"
                              value={editFields.totalQty || ''}
                              onChange={(e) => handleEditChange('totalQty', e.target.value)}
                            />
                          ) : (
                            item.totalQty
                          )}
                        </td>
                        <td className="border p-2">
                          {isEditing ? (
                            <select
                              className="border p-1 rounded bg-white text-xs"
                              value={editFields.department || ''}
                              onChange={(e) => handleEditChange('department', e.target.value)}
                            >
                              <option value="음성공장 합성팀">음성공장 합성팀</option>
                              <option value="음성공장 품질팀">음성공장 품질팀</option>
                              <option value="화성공장">화성공장</option>
                            </select>
                          ) : (
                            item.department
                          )}
                        </td>
                        <td className="border p-2">
                          {isEditing ? (
                            <input
                              type="text"
                              className="border p-1 rounded text-xs w-32"
                              value={editFields.remarks || ''}
                              onChange={(e) => handleEditChange('remarks', e.target.value)}
                            />
                          ) : (
                            item.remarks
                          )}
                        </td>
                        <td className="border p-2">
                          <div className="flex justify-center gap-1">
                            {isEditing ? (
                              <>
                                <button
                                  onClick={() => saveEditing(item.id)}
                                  className="border bg-blue-600 text-white px-2 py-1 rounded hover:bg-blue-700 text-xs font-semibold"
                                >
                                  저장
                                </button>
                                <button
                                  onClick={() => setEditingId(null)}
                                  className="border bg-gray-100 text-gray-700 px-2 py-1 rounded hover:bg-gray-200 text-xs"
                                >
                                  취소
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  onClick={() => startEditing(item)}
                                  className="border bg-gray-50 text-gray-700 px-2 py-1 rounded hover:bg-gray-150 text-xs font-semibold"
                                >
                                  수정
                                </button>
                                <button
                                  onClick={() => deleteItem(item.id)}
                                  className="border bg-red-50 text-red-600 px-2 py-1 rounded hover:bg-red-100 text-xs"
                                >
                                  삭제
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })
                ) : (
                  <tr>
                    <td colSpan={16} className="border p-8 text-gray-500">
                      데이터가 존재하지 않습니다.
                    </td>
                  </tr>
                )
              })()}
            </tbody>
          </table>

          {getSortedLedgerRequests().length > itemsPerPage && (
            <div className="flex justify-center items-center gap-2 mt-6">
              <button
                onClick={() => setLedgerPage((prev) => Math.max(prev - 1, 1))}
                disabled={ledgerPage === 1}
                className="px-3 py-1 border rounded bg-white hover:bg-gray-50 disabled:opacity-50 text-sm font-semibold"
              >
                이전
              </button>
              {Array.from(
                { length: Math.ceil(getSortedLedgerRequests().length / itemsPerPage) },
                (_, idx) => (
                  <button
                    key={idx + 1}
                    onClick={() => setLedgerPage(idx + 1)}
                    className={`px-3 py-1 border rounded text-sm font-semibold ${
                      ledgerPage === idx + 1 ? 'bg-black text-white' : 'bg-white hover:bg-gray-50'
                    }`}
                  >
                    {idx + 1}
                  </button>
                )
              )}
              <button
                onClick={() =>
                  setLedgerPage((prev) =>
                    Math.min(prev + 1, Math.ceil(getSortedLedgerRequests().length / itemsPerPage))
                  )
                }
                disabled={
                  ledgerPage === Math.ceil(getSortedLedgerRequests().length / itemsPerPage)
                }
                className="px-3 py-1 border rounded bg-white hover:bg-gray-50 disabled:opacity-50 text-sm font-semibold"
              >
                다음
              </button>
            </div>
          )}
        </div>
      )}

      {/* 결과통보 탭 */}
      {activeTab === 'result' && (
        <div className="overflow-x-auto relative z-10 bg-white/80 p-4 rounded border">
          <div className="mb-4 flex gap-3 items-center flex-wrap">
            <select
              className="border p-2 rounded bg-white"
              value={searchYear}
              onChange={(e) => {
                setSearchYear(e.target.value)
                setResultPage(1)
              }}
            >
              <option value="">전체 년도</option>
              {availableYears.map((year) => (
                <option key={year} value={year}>
                  {year}년
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="품목명 검색"
              className="border p-2 rounded"
              value={searchProduct}
              onChange={(e) => {
                setSearchProduct(e.target.value)
                setResultPage(1)
              }}
            />
            <select
              className="border p-2 rounded bg-white"
              value={searchType}
              onChange={(e) => {
                setSearchType(e.target.value)
                setResultPage(1)
              }}
            >
              <option value="">전체 구분</option>
              <option value="액체원료">액체원료</option>
              <option value="고체원료">고체원료</option>
              <option value="제품">제품</option>
              <option value="중간체">중간체</option>
              <option value="연구품">연구품</option>
              <option value="공정">공정</option>
              <option value="기타">기타</option>
            </select>
            <button
              onClick={downloadResultExcel}
              className="px-4 py-2 bg-green-600 text-white rounded font-semibold hover:bg-green-700"
            >
              Excel 다운로드
            </button>
          </div>

          <table className="w-full border text-center whitespace-nowrap text-sm bg-white">
            <thead className="bg-gray-100">
              <tr>
                <th className="border p-2">No.</th>
                <th className="border p-2">시험항목</th>
                <th className="border p-2">성적번호</th>
                <th className="border p-2">품목명</th>
                <th className="border p-2">제조번호</th>
                <th className="border p-2 bg-blue-50 text-blue-800">담당자</th>
                <th className="border p-2">판정결과</th>
                <th className="border p-2">판정일자</th>
                <th className="border p-2">라벨 발행매수</th>
                <th className="border p-2 min-w-[220px]">선검증 샘플 전달여부 및 일자</th>
                <th className="border p-2">관리</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const filtered = getSortedResultRequests()
                const startIndex = (resultPage - 1) * itemsPerPage
                const paginated = filtered.slice(startIndex, startIndex + itemsPerPage)

                return paginated.length > 0 ? (
                  paginated.map((item, index) => {
                    const isEditing = editingId === item.id
                    const isEmpty = !item.manager

                    return (
                      <tr key={item.id || index} className="hover:bg-gray-50">
                        <td className="border p-2">{startIndex + index + 1}</td>
                        <td className="border p-2">{item.sampleType}</td>
                        <td className="border p-2">{item.reportNo}</td>
                        <td className="border p-2">{item.productName}</td>
                        <td className="border p-2">{item.lotNo || '-'}</td>

                        {/* 담당자 */}
                        <td className="border p-2">
                          {isEditing || isEmpty ? (
                            <select
                              className="border p-1 w-full rounded bg-white text-blue-700 font-semibold"
                              value={
                                editFields._editingRowId === item.id
                                  ? editFields.manager ?? item.manager ?? ''
                                  : item.manager ?? ''
                              }
                              onChange={(e) =>
                                handleResultFieldChange(item, 'manager', e.target.value)
                              }
                            >
                              <option value="">담당자 선택</option>
                              <option value="김정현">김정현</option>
                              <option value="김현서">김현서</option>
                              <option value="신정수">신정수</option>
                              <option value="이지우">이지우</option>
                            </select>
                          ) : (
                            <span className="font-semibold text-blue-700">{item.manager}</span>
                          )}
                        </td>

                        {/* 판정결과 */}
                        <td className="border p-2">
                          {isEditing || isEmpty ? (
                            <select
                              className="border p-1 w-full rounded"
                              value={
                                editFields._editingRowId === item.id
                                  ? editFields.judgement ?? item.judgement ?? ''
                                  : item.judgement ?? ''
                              }
                              onChange={(e) =>
                                handleResultFieldChange(item, 'judgement', e.target.value)
                              }
                            >
                              <option value="">선택</option>
                              <option value="적합">적합</option>
                              <option value="부적합">부적합</option>
                            </select>
                          ) : (
                            item.judgement
                          )}
                        </td>

                        {/* 판정일자 */}
                        <td className="border p-2">
                          {isEditing || isEmpty ? (
                            <input
                              type="date"
                              className="border p-1 w-full rounded"
                              value={
                                editFields._editingRowId === item.id
                                  ? editFields.judgementDate ?? item.judgementDate ?? ''
                                  : item.judgementDate ?? ''
                              }
                              onChange={(e) =>
                                handleResultFieldChange(item, 'judgementDate', e.target.value)
                              }
                            />
                          ) : (
                            item.judgementDate
                          )}
                        </td>

                        {/* 라벨 발행매수 */}
                        <td className="border p-2">
                          {isEditing || isEmpty ? (
                            <select
                              className="border p-1 w-full rounded"
                              value={
                                editFields._editingRowId === item.id
                                  ? editFields.labelQty ?? item.labelQty ?? '없음'
                                  : item.labelQty ?? '없음'
                              }
                              onChange={(e) =>
                                handleResultFieldChange(item, 'labelQty', e.target.value)
                              }
                            >
                              <option value="없음">없음</option>
                              {Array.from({ length: 500 }, (_, i) => (
                                <option key={i + 1} value={String(i + 1)}>
                                  {i + 1}매
                                </option>
                              ))}
                            </select>
                          ) : (
                            item.labelQty
                          )}
                        </td>

                        {/* 선검증 샘플 전달여부 및 전달일자: 제품에만 해당 */}
                        <td className="border p-2 min-w-[220px] text-center align-middle">
                          {item.sampleType !== '제품' ? (
                            <span className="text-gray-500">해당없음</span>
                          ) : isEditing || isEmpty ? (
                            <div className="flex flex-col gap-2 min-w-[190px]">
                              <select
                                className="border p-1 w-full rounded bg-white"
                                value={
                                  editFields._editingRowId === item.id
                                    ? editFields.preValidationDeliveryStatus ??
                                      item.preValidationDeliveryStatus ??
                                      '미전달'
                                    : item.preValidationDeliveryStatus ?? '미전달'
                                }
                                onChange={(e) =>
                                  handleResultFieldChange(
                                    item,
                                    'preValidationDeliveryStatus',
                                    e.target.value
                                  )
                                }
                              >
                                <option value="미전달">미전달</option>
                                <option value="전달">전달</option>
                              </select>
                              <div className="flex items-center gap-2">
                                <label className="text-xs text-gray-600 whitespace-nowrap">
                                  전달일자
                                </label>
                                <input
                                  type="date"
                                  className="border p-1 rounded w-full min-w-0"
                                  value={
                                    editFields._editingRowId === item.id
                                      ? editFields.preValidationDeliveryDate ??
                                        item.preValidationDeliveryDate ??
                                        ''
                                      : item.preValidationDeliveryDate ?? ''
                                  }
                                  onChange={(e) =>
                                    handleResultFieldChange(
                                      item,
                                      'preValidationDeliveryDate',
                                      e.target.value
                                    )
                                  }
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col gap-1">
                              <span
                                className={
                                  item.preValidationDeliveryStatus === '전달'
                                    ? 'font-semibold text-green-700'
                                    : 'text-gray-600'
                                }
                              >
                                {item.preValidationDeliveryStatus ?? '미전달'}
                              </span>
                              <span className="text-xs text-gray-600">
                                전달일자: {item.preValidationDeliveryDate || '-'}
                              </span>
                            </div>
                          )}
                        </td>

                        <td className="border p-2">
                          <div className="flex gap-1 justify-center">
                            {isEditing || isEmpty ? (
                              <button
                                onClick={() => saveItem(item.id, item)}
                                className="px-2 py-1 bg-green-600 text-white text-xs rounded"
                              >
                                저장
                              </button>
                            ) : (
                              <button
                                onClick={() => startEdit(item)}
                                className="px-2 py-1 border border-black text-xs rounded hover:bg-gray-100"
                              >
                                수정
                              </button>
                            )}
                            <button
                              onClick={() => deleteResultItem(item.id)}
                              className="px-2 py-1 border border-red-500 text-red-500 text-xs rounded hover:bg-red-50"
                            >
                              삭제
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                ) : (
                  <tr>
                    <td colSpan={11} className="border p-8 text-gray-500">
                      데이터가 존재하지 않습니다.
                    </td>
                  </tr>
                )
              })()}
            </tbody>
          </table>

          {/* 페이지네이션 UI */}
          {getSortedResultRequests().length > itemsPerPage && (
            <div className="flex justify-center items-center gap-2 mt-6">
              <button
                onClick={() => setResultPage((prev) => Math.max(prev - 1, 1))}
                disabled={resultPage === 1}
                className="px-3 py-1 border rounded bg-white hover:bg-gray-50 disabled:opacity-50"
              >
                이전
              </button>
              {Array.from(
                { length: Math.ceil(getSortedResultRequests().length / itemsPerPage) },
                (_, idx) => (
                  <button
                    key={idx + 1}
                    onClick={() => setResultPage(idx + 1)}
                    className={`px-3 py-1 border rounded ${
                      resultPage === idx + 1 ? 'bg-black text-white' : 'bg-white'
                    }`}
                  >
                    {idx + 1}
                  </button>
                )
              )}
              <button
                onClick={() =>
                  setResultPage((prev) =>
                    Math.min(prev + 1, Math.ceil(getSortedResultRequests().length / itemsPerPage))
                  )
                }
                disabled={
                  resultPage === Math.ceil(getSortedResultRequests().length / itemsPerPage)
                }
                className="px-3 py-1 border rounded bg-white hover:bg-gray-50 disabled:opacity-50"
              >
                다음
              </button>
            </div>
          )}
        </div>
      )}

      {/* 관리자 전용: 사용자 승인 탭 */}
      {activeTab === 'users' && userProfile?.role === 'admin' && (
        <div className="overflow-x-auto relative z-10 bg-white/90 p-4 rounded border">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h2 className="text-lg font-bold">회원가입 승인 관리</h2>
              <p className="text-xs text-gray-500">
                승인 상태가 &apos;approved&apos;인 사용자만 시스템에 로그인하여 이용할 수 있습니다.
              </p>
            </div>
            <button
              onClick={fetchPendingUsers}
              className="border px-3 py-1.5 rounded text-sm bg-white hover:bg-gray-50 font-semibold"
            >
              목록 새로고침
            </button>
          </div>

          {isUsersLoading ? (
            <div className="p-8 text-center text-gray-500 text-sm">사용자 목록을 불러오는 중...</div>
          ) : (
            <table className="w-full border text-sm text-center whitespace-nowrap bg-white">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border p-2">이름</th>
                  <th className="border p-2">이메일</th>
                  <th className="border p-2">권한</th>
                  <th className="border p-2">승인 상태</th>
                  <th className="border p-2">가입일</th>
                  <th className="border p-2">관리</th>
                </tr>
              </thead>
              <tbody>
                {pendingUsers.length > 0 ? (
                  pendingUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-gray-50">
                      <td className="border p-2 font-semibold">{u.full_name || '-'}</td>
                      <td className="border p-2">{u.email}</td>
                      <td className="border p-2">{u.role === 'admin' ? '관리자' : '일반사용자'}</td>
                      <td className="border p-2">
                        {u.status === 'approved' && (
                          <span className="px-2 py-0.5 rounded text-xs font-bold bg-green-100 text-green-800">
                            승인됨
                          </span>
                        )}
                        {u.status === 'pending' && (
                          <span className="px-2 py-0.5 rounded text-xs font-bold bg-yellow-100 text-yellow-800">
                            승인대기
                          </span>
                        )}
                        {u.status === 'rejected' && (
                          <span className="px-2 py-0.5 rounded text-xs font-bold bg-red-100 text-red-800">
                            반려됨
                          </span>
                        )}
                      </td>
                      <td className="border p-2 text-xs text-gray-600">
                        {u.created_at ? String(u.created_at).substring(0, 10) : '-'}
                      </td>
                      <td className="border p-2">
                        <div className="flex justify-center gap-2">
                          <button
                            onClick={() => handleUpdateUserStatus(u.id, 'approved')}
                            disabled={u.status === 'approved'}
                            className="px-3 py-1 bg-blue-600 text-white rounded text-xs font-semibold hover:bg-blue-700 disabled:opacity-40"
                          >
                            승인
                          </button>
                          <button
                            onClick={() => handleUpdateUserStatus(u.id, 'rejected')}
                            disabled={u.status === 'rejected'}
                            className="px-3 py-1 bg-red-50 text-red-600 border border-red-300 rounded text-xs font-semibold hover:bg-red-100 disabled:opacity-40"
                          >
                            반려
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="border p-8 text-gray-500">
                      등록된 사용자가 없습니다.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}
