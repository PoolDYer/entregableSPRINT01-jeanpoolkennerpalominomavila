resource "aws_vpc" "app" {
  cidr_block           = "10.70.0.0/16"
  enable_dns_support   = true
  enable_dns_hostnames = true
}

resource "aws_internet_gateway" "public" {
  vpc_id = aws_vpc.app.id
}

resource "aws_subnet" "public" {
  for_each          = local.zones_app
  vpc_id            = aws_vpc.app.id
  availability_zone = each.value
  cidr_block        = cidrsubnet(aws_vpc.app.cidr_block, 8, tonumber(each.key))
}

resource "aws_subnet" "app" {
  for_each          = local.zones_app
  vpc_id            = aws_vpc.app.id
  availability_zone = each.value
  cidr_block        = cidrsubnet(aws_vpc.app.cidr_block, 8, 10 + tonumber(each.key))
}

resource "aws_subnet" "data" {
  for_each          = local.zones
  vpc_id            = aws_vpc.app.id
  availability_zone = each.value
  cidr_block        = cidrsubnet(aws_vpc.app.cidr_block, 8, 20 + tonumber(each.key))
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.app.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.public.id
  }
}

resource "aws_route_table_association" "public" {
  for_each       = aws_subnet.public
  subnet_id      = each.value.id
  route_table_id = aws_route_table.public.id
}

resource "aws_eip" "nat" {
  for_each = local.zones_app
  domain   = "vpc"
}

resource "aws_nat_gateway" "app" {
  for_each      = aws_subnet.public
  allocation_id = aws_eip.nat[each.key].id
  subnet_id     = each.value.id
  depends_on    = [aws_internet_gateway.public]
}

resource "aws_route_table" "app" {
  for_each = aws_nat_gateway.app
  vpc_id   = aws_vpc.app.id
  route {
    cidr_block     = "0.0.0.0/0"
    nat_gateway_id = each.value.id
  }
}

resource "aws_route_table_association" "app" {
  for_each       = aws_subnet.app
  subnet_id      = each.value.id
  route_table_id = aws_route_table.app[each.key].id
}

resource "aws_route_table" "data" {
  vpc_id = aws_vpc.app.id
}

resource "aws_route_table_association" "data" {
  for_each       = aws_subnet.data
  subnet_id      = each.value.id
  route_table_id = aws_route_table.data.id
}

resource "aws_security_group" "tier" {
  for_each = toset(["alb", "app", "data"])
  name     = "${var.name}-${each.key}"
  vpc_id   = aws_vpc.app.id
}

resource "aws_vpc_security_group_ingress_rule" "https" {
  security_group_id = aws_security_group.tier["alb"].id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
}

resource "aws_vpc_security_group_egress_rule" "alb" {
  for_each                     = toset(["3200", "3400"])
  security_group_id            = aws_security_group.tier["alb"].id
  referenced_security_group_id = aws_security_group.tier["app"].id
  ip_protocol                  = "tcp"
  from_port                    = tonumber(each.key)
  to_port                      = tonumber(each.key)
}

resource "aws_vpc_security_group_ingress_rule" "app" {
  for_each                     = toset(["3200", "3400"])
  security_group_id            = aws_security_group.tier["app"].id
  referenced_security_group_id = aws_security_group.tier["alb"].id
  ip_protocol                  = "tcp"
  from_port                    = tonumber(each.key)
  to_port                      = tonumber(each.key)
}

resource "aws_vpc_security_group_ingress_rule" "data" {
  for_each                     = toset(["5432", "6379", "5671"])
  security_group_id            = aws_security_group.tier["data"].id
  referenced_security_group_id = aws_security_group.tier["app"].id
  ip_protocol                  = "tcp"
  from_port                    = tonumber(each.key)
  to_port                      = tonumber(each.key)
}

resource "aws_vpc_security_group_egress_rule" "app" {
  security_group_id = aws_security_group.tier["app"].id
  ip_protocol       = "-1"
  cidr_ipv4         = "0.0.0.0/0"
}
