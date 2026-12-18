# 구성원 프로필 편집 설정

이 홈페이지는 정적 파일로 호스팅되므로 로그인과 저장에는 Supabase가 필요합니다. 스테이징과 운영 프로젝트를 별도로 만들고, **작업 브랜치를 시험할 때는 스테이징만 설정**하세요.

## Supabase 프로젝트 준비

1. 기존 프로젝트에는 적용되지 않은 마이그레이션만 순서대로 실행합니다: `migrations/20261130_admin_reorder_members.sql`, `migrations/20261130_member_admin_flag_policy.sql`, `migrations/20261201_grant_member_profile_service_role.sql`, `migrations/20261201_member_contacts.sql`, `migrations/20261201_donation_usage_reports.sql`, `migrations/20261201_donation_usage_report_storage.sql`, `migrations/20261201_research_activities.sql`, `migrations/20261201_research_activity_storage.sql`, `migrations/20261202_remove_research_activity_cover_image.sql`, `migrations/20261204_site_content_categories.sql`, `migrations/20261211_consolidate_content_categories.sql`.
2. Auth 설정에서 이메일 로그인을 켜고 Site URL을 `https://www.plrikorea.org/member-edit.html`로 설정합니다. Redirect URLs에도 `https://www.plrikorea.org/member-edit.html`을 허용하고, 이전 배포 주소 `https://polalab-org.pages.dev/member-edit.html`은 구버전 링크 호환을 위해 당분간 유지합니다. 로컬·프리뷰에서 시험할 경우 해당 주소도 추가합니다.
3. 최초 어드민과 기존 구성원 계정은 Supabase Dashboard의 Authentication > Users에서 초대합니다. 프로필 관리 화면에서 새 구성원을 추가하거나 이메일 정보를 저장해도 초대 메일은 보내지 않습니다. 이메일이 이미 Supabase Auth 계정에 연결되어 있으면 그 계정을 초대 없이 연결합니다. 저장할 이메일이 다른 프로필이나 로그인 계정에서 사용 중이면 변경을 거부합니다.
4. `admin-account.sql`의 이메일 자리표시자를 실제 관리자 이메일로 바꿔 스테이징 프로젝트에서 실행합니다. 이 계정은 모든 구성원 프로필을 수정할 수 있습니다.
5. 구성원 초대는 파일 하단의 SQL 예제를 사용해 각 계정을 정확히 한 프로필에 연결합니다. 기존 구성원에게 어드민 권한을 줄 때는 프로필 관리 화면의 `어드민 권한` 항목을 사용합니다.
6. Project Settings > API에서 프로젝트 URL과 publishable/anon 키를 `js/supabase-config.js`의 `staging`에 입력합니다. `service_role` 또는 `sb_secret_` 키는 브라우저 코드에 넣지 않습니다.

## 어드민 프로필 목록 관리 서버 설정

구성원 추가·삭제, 로그인 이메일 연결·수정, 어드민 권한 변경에는 Supabase Auth Admin API가 필요합니다. 브라우저에 비밀 키를 넣지 않도록 Cloudflare Pages의 스테이징 미리보기 환경 변수에 `SUPABASE_URL`을 일반 변수로, `SUPABASE_SECRET_KEY` (또는 기존 `service_role` 키)를 Secret으로 설정하세요. `SUPABASE_SECRET_KEY`는 서버 함수에서만 사용합니다. 운영 프로젝트에는 별도 승인 전까지 설정하지 마세요.

구성원 목록 관리 API는 모든 요청에서 Supabase 세션과 `member_access.is_admin`을 서버에서 확인합니다. 새 프로필은 목록 마지막에 추가되며, 저장 시 프로필/로그인 계정 간 이메일 중복을 확인합니다. 프로필 관리 화면에서 초대 메일은 보내지 않습니다. 이메일은 공개 프로필 테이블과 분리된 `member_contacts`에 저장해 익명 사용자와 일반 구성원이 읽을 수 없게 합니다. 삭제는 프로필과 편집 권한 연결만 제거하며 Auth 로그인 계정은 보존합니다. 마지막 어드민 권한은 회수하거나 프로필 삭제로 없앨 수 없습니다.

기부금 활용실적은 `donation_usage_reports`에 연도별 한 건씩 저장합니다. `report_year`는 기본 키이며, `statement_pdf_path`에는 Supabase Storage의 PDF 객체 경로를 저장합니다. `donation-usage-reports` 공개 버킷에 PDF를 보관하며, 홈페이지에서는 누구나 볼 수 있고 업로드와 삭제는 어드민만 할 수 있습니다. 프로필 관리 화면의 기부금 활용실적 메뉴에서 해당년도와 PDF 파일을 함께 추가하거나 삭제할 수 있습니다.

연구소 활동은 `research_activities`에 등록합니다. `activity_date`는 `date`형(YYYY-MM-DD)이며, 분야, 제목, 내용, PDF 또는 사진 중 한 개의 첨부 경로와 정렬 순서를 저장합니다. 공개 버킷 `research-activity-assets`에 첨부 파일을 저장하며, 공개 조회와 어드민 업로드·수정·삭제를 허용합니다. `research-activity-assets`는 PDF/JPEG/PNG/WebP/GIF를 최대 20MB까지 허용합니다.

`site_content_categories`는 홈페이지 콘텐츠의 분야 목록입니다. `display_order` 기준으로 정책·법령 연구, 공익활동, 기타, 언론보도, 옥샘서재가 표시됩니다. 공개 페이지에서 읽을 수 있으며, 카테고리 변경은 마이그레이션으로 관리합니다. 2026-12-11 마이그레이션은 입법·교육·연구 활동 15건을 정책·법령 연구로 통합하고 공익활동을 추가하며, 공지사항 1건과 해당 분야를 제거합니다.

초기 프로필 중 로그인 계정이 아직 연결되지 않은 구성원은 실제 주소와 혼동되지 않도록 `member-id@example.invalid` 형식의 자리표시 이메일을 보여 줍니다. `.invalid` 주소는 초대 메일에 사용할 수 없으므로 계정을 연결할 때 실제 이메일로 바꿔야 합니다.

## 동작 확인과 운영 분리

- 스테이징 프로젝트에서 기존 13명 프로필과 사진을 확인하고, 관리자 이메일로 로그인해 임의의 프로필을 수정합니다. 구성원 계정은 자기 프로필만 수정할 수 있어야 합니다.
- 로그인 링크의 Redirect URLs에 Cloudflare Pages 브랜치 프리뷰 URL을 등록해야 합니다. 브랜치 별칭은 GitHub 푸시 후 Cloudflare Pages가 배포를 생성하면 확인할 수 있습니다.
- 운영 도메인(`polalab.org`, `www.polalab.org`, `www.plrikorea.org`, `polalab-org.pages.dev`)은 `production` 설정을 선택합니다. 운영 Supabase 프로젝트와 키는 별도로 준비하세요. 운영 프로젝트 설정 및 배포는 별도 승인 후 진행합니다.
- 스테이징에서 만든 회원·프로필 변경은 운영 DB에 복사되지 않습니다. 배포 후 구성원이 실제로 프로필을 관리하려면 운영 프로젝트에도 동일한 스키마, 초기 데이터, 초대/권한 연결이 필요합니다.
- 로그인 상태에서 한 시간 동안 입력·클릭 등 활동이 없으면 자동 로그아웃됩니다.

## 보안 정책

`schema.sql`은 공개 프로필 읽기, 본인 프로필 수정, 관리자 전체 수정, 본인 사진 업로드를 RLS로 제한합니다. 브라우저에서 직접 프로필을 만들거나 삭제할 수 없으며, Cloudflare Pages 서버 함수가 요청자 어드민 권한을 확인한 뒤 처리합니다. 사진을 지정하지 않은 프로필은 `/images/default-member.svg`를 사용합니다.
