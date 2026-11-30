# 구성원 프로필 편집 설정

이 홈페이지는 정적 파일로 호스팅되므로 로그인과 저장에는 Supabase가 필요합니다. 스테이징과 운영 프로젝트를 별도로 만들고, **작업 브랜치를 시험할 때는 스테이징만 설정**하세요.

## Supabase 프로젝트 준비

1. Supabase에서 스테이징 프로젝트를 만들고 SQL Editor에서 `schema.sql`, 이어서 `seed.sql`을 실행합니다.
2. Auth 설정에서 이메일 로그인을 켜고 Site URL과 Redirect URLs에 로컬 미리보기 주소와 브랜치 프리뷰 주소를 등록합니다. 각 도메인의 `member.html` 경로를 허용해야 로그인 메일 링크가 올바르게 돌아옵니다. 프로필 편집 페이지에서 시작한 로그인도 이 경로로 복귀한 뒤 편집 화면으로 이동합니다.
3. Supabase Dashboard의 Authentication > Users에서 구성원 이메일을 초대합니다. 앱 로그인은 기존 계정만 허용합니다.
4. `admin-account.sql`의 이메일 자리표시자를 실제 관리자 이메일로 바꿔 스테이징 프로젝트에서 실행합니다. 이 계정은 모든 구성원 프로필을 수정할 수 있습니다.
5. 구성원 초대는 파일 하단의 SQL 예제를 사용해 각 계정을 정확히 한 프로필에 연결합니다. 같은 이메일을 관리자와 구성원 역할에 동시에 연결하지 않습니다.
6. Project Settings > API에서 프로젝트 URL과 publishable/anon 키를 `js/supabase-config.js`의 `staging`에 입력합니다. `service_role` 또는 `sb_secret_` 키는 브라우저 코드에 넣지 않습니다.

## 동작 확인과 운영 분리

- 스테이징 프로젝트에서 기존 13명 프로필과 사진을 확인하고, 관리자 이메일로 로그인해 임의의 프로필을 수정합니다. 구성원 계정은 자기 프로필만 수정할 수 있어야 합니다.
- 로그인 링크의 Redirect URLs에 Cloudflare Pages 브랜치 프리뷰 URL을 등록해야 합니다. 브랜치 별칭은 GitHub 푸시 후 Cloudflare Pages가 배포를 생성하면 확인할 수 있습니다.
- 운영 도메인(`polalab.org`, `www.polalab.org`, `polalab-org.pages.dev`)은 `production` 설정을 선택합니다. 운영 Supabase 프로젝트와 키는 별도로 준비하세요. 운영 프로젝트 설정 및 배포는 별도 승인 후 진행합니다.
- 스테이징에서 만든 회원·프로필 변경은 운영 DB에 복사되지 않습니다. 배포 후 구성원이 실제로 프로필을 관리하려면 운영 프로젝트에도 동일한 스키마, 초기 데이터, 초대/권한 연결이 필요합니다.

## 보안 정책

`schema.sql`은 공개 프로필 읽기, 본인 프로필 수정, 관리자 전체 수정, 본인 사진 업로드를 RLS로 제한합니다. 신규 가입·프로필 생성·삭제는 브라우저에서 허용하지 않습니다. 관리자는 Supabase Dashboard를 통해 초대하고 `member_access`에 등록합니다.
